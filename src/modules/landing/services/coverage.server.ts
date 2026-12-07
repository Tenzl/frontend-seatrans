import { unstable_cache } from "next/cache";
import { after } from "next/server";
import { getServerApiUrl } from "@/shared/config/server-api.config";
import { loadCoverage } from "./coverageService";
import bundledCoverage from "./coverageSnapshot.json";
import {
  COVERAGE_CACHE_SECONDS,
  isFreshCoverage,
  type CoverageSnapshot,
} from "./coverageSnapshot";

const FALLBACK_AFTER_MS = 150;
const UPSTREAM_TIMEOUT_MS = 6000;
const pendingByApi = new Map<string, Promise<CoverageSnapshot>>();
const fallbackSnapshot: CoverageSnapshot = {
  fetchedAt: bundledCoverage.fetchedAt,
  network: {
    ...bundledCoverage.network,
    mapped: bundledCoverage.network.mapped.map(({ coordinates: [x, y], ...province }) => ({
      ...province,
      coordinates: [x, y],
    })),
  },
};

function loadSnapshot(apiUrl: string): Promise<CoverageSnapshot> {
  const pending = pendingByApi.get(apiUrl);
  if (pending) return pending;

  const request = loadCoverage(
    (endpoint, signal) => fetch(`${apiUrl}${endpoint}`, { cache: "no-store", signal }),
    AbortSignal.timeout(UPSTREAM_TIMEOUT_MS),
  )
    .then((network) => ({ network, fetchedAt: new Date().toISOString() }))
    .catch((error: unknown) => {
      console.warn("Could not refresh operations coverage", error instanceof Error ? error.message : "Unknown error");
      throw error;
    })
    .finally(() => pendingByApi.delete(apiUrl));

  pendingByApi.set(apiUrl, request);
  return request;
}

const getCachedSnapshot = unstable_cache(
  loadSnapshot,
  ["operations-coverage-v1"],
  { revalidate: COVERAGE_CACHE_SECONDS },
);

export async function getOperationsCoverage(waitForRefresh = false): Promise<CoverageSnapshot> {
  const apiUrl = getServerApiUrl();
  const snapshot = await getCachedSnapshot(apiUrl);
  if (waitForRefresh && !isFreshCoverage(snapshot)) {
    // The data cache starts a revalidation when it serves a stale result.
    return pendingByApi.get(apiUrl) ?? snapshot;
  }
  return snapshot;
}

export async function getInitialOperationsCoverage() {
  const request = getOperationsCoverage().catch(() => null);
  let timer: ReturnType<typeof setTimeout> | undefined;
  const deadline = new Promise<null>((resolve) => {
    timer = setTimeout(() => resolve(null), FALLBACK_AFTER_MS);
  });

  const snapshot = await Promise.race([request, deadline]);
  clearTimeout(timer);
  if (snapshot) return { snapshot, stale: !isFreshCoverage(snapshot) };

  // Keep a cold cache fill alive after the fallback map has been sent.
  after(async () => { await request; });
  return { snapshot: fallbackSnapshot, stale: true };
}
