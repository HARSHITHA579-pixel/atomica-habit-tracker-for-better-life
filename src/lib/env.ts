export type AtomicaDataMode = "mock" | "api";

const rawMode = process.env.NEXT_PUBLIC_ATOMICA_DATA_MODE;
const rawBaseUrl = process.env.NEXT_PUBLIC_ATOMICA_API_BASE_URL ?? "";
const rawTimeout = Number(process.env.NEXT_PUBLIC_ATOMICA_API_TIMEOUT_MS ?? "12000");

/**
 * Public-only runtime configuration for the frontend integration layer.
 * Never store cloud credentials, secret keys, or service-account tokens here.
 */
export const atomicaEnv = {
  dataMode: (rawMode === "api" ? "api" : "mock") as AtomicaDataMode,
  apiBaseUrl: rawBaseUrl.replace(/\/+$/, ""),
  apiTimeoutMs: Number.isFinite(rawTimeout) && rawTimeout >= 1000 ? rawTimeout : 12000,
} as const;
