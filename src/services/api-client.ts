import { getUserTimeZone } from "@/lib/date-utils";
import { atomicaEnv } from "@/lib/env";
import { ContractValidationError } from "@/lib/validation/schemas";
import type { ApiErrorCode, ApiErrorPayload, ApiResponse } from "@/types/api-contracts";

export class AtomicaApiError extends Error {
  readonly code: ApiErrorCode;
  readonly status: number;
  readonly details?: Record<string, string>;
  readonly requestId?: string;
  readonly retryable: boolean;

  constructor(
    message: string,
    options: {
      code: ApiErrorCode;
      status?: number;
      details?: Record<string, string>;
      requestId?: string;
      retryable?: boolean;
    }
  ) {
    super(message);
    this.name = "AtomicaApiError";
    this.code = options.code;
    this.status = options.status ?? 0;
    this.details = options.details;
    this.requestId = options.requestId;
    this.retryable = Boolean(options.retryable);
  }
}

export interface ApiRequestOptions {
  method?: "GET" | "POST" | "PATCH" | "PUT" | "DELETE";
  body?: unknown;
  query?: Record<string, string | number | boolean | undefined>;
  headers?: Record<string, string>;
  timeoutMs?: number;
  signal?: AbortSignal;
}

function mapStatusToErrorCode(status: number): ApiErrorCode {
  if (status === 401) return "UNAUTHORIZED";
  if (status === 403) return "FORBIDDEN";
  if (status === 404) return "NOT_FOUND";
  if (status === 409) return "CONFLICT";
  if (status === 422 || status === 400) return "VALIDATION_ERROR";
  if (status === 429) return "RATE_LIMITED";
  return "SERVER_ERROR";
}

function buildUrl(
  path: string,
  query?: Record<string, string | number | boolean | undefined>
): string {
  const base = atomicaEnv.apiBaseUrl;
  const normalizedPath = path.startsWith("/") ? path : `/${path}`;
  const raw = `${base}${normalizedPath}`;

  if (!query) return raw;
  const params = new URLSearchParams();
  for (const [k, v] of Object.entries(query)) {
    if (v !== undefined) {
      params.set(k, String(v));
    }
  }
  const qs = params.toString();
  return qs ? `${raw}?${qs}` : raw;
}

export function normalizeUnknownError(err: unknown): AtomicaApiError {
  if (err instanceof AtomicaApiError) return err;
  if (err instanceof ContractValidationError) {
    return new AtomicaApiError(err.message, {
      code: "VALIDATION_ERROR",
      status: 400,
      details: err.details,
      retryable: false,
    });
  }
  if (err instanceof Error && err.name === "AbortError") {
    return new AtomicaApiError("Request timed out before completing.", {
      code: "TIMEOUT",
      retryable: true,
    });
  }
  if (err instanceof Error) {
    return new AtomicaApiError(err.message, {
      code: "NETWORK_ERROR",
      retryable: true,
    });
  }
  return new AtomicaApiError("An unexpected error occurred.", {
    code: "SERVER_ERROR",
    retryable: false,
  });
}

/**
 * Cloud-agnostic HTTP transport client.
 * Uses credentialed cookies (`credentials: "include"`) or reverse-proxied auth headers
 * so secrets and cloud credentials never reside in browser storage or client code.
 */
export async function apiRequest<T>(
  path: string,
  options: ApiRequestOptions = {}
): Promise<ApiResponse<T>> {
  const controller = new AbortController();
  const timeout = setTimeout(
    () => controller.abort(),
    options.timeoutMs ?? atomicaEnv.apiTimeoutMs
  );

  if (options.signal) {
    options.signal.addEventListener("abort", () => controller.abort(), {
      once: true,
    });
  }

  try {
    const response = await fetch(buildUrl(path, options.query), {
      method: options.method ?? "GET",
      credentials: "include",
      signal: controller.signal,
      headers: {
        "Content-Type": "application/json",
        Accept: "application/json",
        "X-User-Timezone": getUserTimeZone(),
        ...options.headers,
      },
      body: options.body !== undefined ? JSON.stringify(options.body) : undefined,
    });

    const payload = (await response
      .json()
      .catch(() => null)) as ApiResponse<T> | { error?: ApiErrorPayload; message?: string } | null;

    if (!response.ok) {
      const errObj =
        payload && "error" in payload && payload.error ? payload.error : null;
      throw new AtomicaApiError(
        errObj?.message ||
          (payload && "message" in payload && typeof payload.message === "string"
            ? payload.message
            : `Request failed with HTTP ${response.status}`),
        {
          code: errObj?.code ?? mapStatusToErrorCode(response.status),
          status: response.status,
          details: errObj?.details,
          requestId: errObj?.requestId,
          retryable: errObj?.retryable ?? response.status >= 500,
        }
      );
    }

    if (payload && "ok" in payload && "meta" in payload) {
      if (!payload.ok && payload.error) {
        throw new AtomicaApiError(payload.error.message, {
          code: payload.error.code,
          status: response.status,
          details: payload.error.details,
          requestId: payload.error.requestId,
          retryable: payload.error.retryable,
        });
      }
      return payload;
    }

    return {
      ok: true,
      data: payload as T,
      error: null,
      meta: {
        timestamp: new Date().toISOString(),
        timezone: getUserTimeZone(),
      },
    };
  } catch (err) {
    throw normalizeUnknownError(err);
  } finally {
    clearTimeout(timeout);
  }
}
