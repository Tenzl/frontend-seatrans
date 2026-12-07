import type { CoverageNetwork } from "./coverageService";

export interface CoverageSnapshot {
  network: CoverageNetwork;
  fetchedAt: string;
}

export const COVERAGE_CACHE_SECONDS = 60 * 60;

export function isFreshCoverage(snapshot: CoverageSnapshot): boolean {
  return Date.now() - Date.parse(snapshot.fetchedAt) < COVERAGE_CACHE_SECONDS * 1000;
}
