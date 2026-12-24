import { atomicaEnv } from "@/lib/env";
import { httpAtomicaAdapter } from "@/services/adapters/http-atomica-adapter";
import { mockAtomicaAdapter } from "@/services/adapters/mock-atomica-adapter";
import type { AtomicaBackendClient } from "@/services/contracts/atomica-backend.contract";

/**
 * Returns the active backend integration client.
 * - `mock`: LocalStorage persistence + simulated preview helpers (default).
 * - `api`: REST client targeting NEXT_PUBLIC_ATOMICA_API_BASE_URL.
 */
export function getAtomicaBackendClient(): AtomicaBackendClient {
  if (atomicaEnv.dataMode === "api") {
    return httpAtomicaAdapter;
  }
  return mockAtomicaAdapter;
}

export const atomicaBackendClient: AtomicaBackendClient =
  getAtomicaBackendClient();
