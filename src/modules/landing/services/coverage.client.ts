"use client";

import type { CoverageSnapshot } from "./coverageSnapshot";

const RETRY_INTERVAL_MS = 30_000;
const listeners = new Set<() => void>();
let current: CoverageSnapshot | null = null;
let pending: Promise<void> | null = null;
let lastAttempt: number | null = null;

export function subscribeToCoverage(listener: () => void) {
  listeners.add(listener);
  return () => { listeners.delete(listener); };
}

export function getBrowserCoverage() {
  return current;
}

export function getServerBrowserCoverage() {
  return null;
}

export function rememberCoverage(snapshot: CoverageSnapshot) {
  if (current && Date.parse(current.fetchedAt) >= Date.parse(snapshot.fetchedAt)) return;
  current = snapshot;
  listeners.forEach((listener) => listener());
}

export async function refreshCoverage(manual = false): Promise<void> {
  if (pending) return pending;
  if (!manual && lastAttempt !== null && Date.now() - lastAttempt < RETRY_INTERVAL_MS) return;

  lastAttempt = Date.now();
  pending = (async () => {
    const response = await fetch("/api/operations-coverage", {
      cache: "no-store",
      signal: AbortSignal.timeout(8000),
    });
    if (!response.ok) throw new Error("Could not refresh coverage");
    const { data }: { data?: CoverageSnapshot } = await response.json();
    if (
      !data ||
      !Number.isFinite(Date.parse(data.fetchedAt)) ||
      !Array.isArray(data.network?.mapped) ||
      !Array.isArray(data.network?.unmapped)
    ) {
      throw new Error("Invalid coverage response");
    }
    rememberCoverage(data);
  })().finally(() => { pending = null; });

  return pending;
}
