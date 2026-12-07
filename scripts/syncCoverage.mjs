import { randomUUID } from "node:crypto";
import { rename, rm, writeFile } from "node:fs/promises";
import { registerHooks } from "node:module";
import { loadEnvFile } from "node:process";

const sourceRoot = new URL("../src/", import.meta.url);
const output = new URL(
  "../src/modules/landing/services/coverageSnapshot.json",
  import.meta.url,
);

async function syncCoverage(origin) {
  try {
    loadEnvFile(new URL("../.env.local", import.meta.url));
  } catch (error) {
    if (error.code !== "ENOENT") throw error;
  }
  if (origin) process.env.API_PROXY_TARGET = origin;

  // Load the same TypeScript coverage reader as the frontend tests.
  const hooks = registerHooks({
    resolve(specifier, context, nextResolve) {
      const resolved = specifier.startsWith("@/")
        ? new URL(specifier.slice(2) + ".ts", sourceRoot).href
        : specifier;
      const result = nextResolve(resolved, context);
      if (result.url.startsWith(sourceRoot.href) && result.url.endsWith(".ts")) {
        return { ...result, format: "module-typescript" };
      }
      return result;
    },
  });

  try {
    const [{ loadCoverage }, { getServerApiUrl }] = await Promise.all([
      import("../src/modules/landing/services/coverageService.ts"),
      import("../src/shared/config/server-api.config.ts"),
    ]);
    const apiUrl = getServerApiUrl();
    const network = await loadCoverage(
      (endpoint, signal) => fetch(apiUrl + endpoint, { signal }),
      AbortSignal.timeout(30_000),
    );
    const snapshot = { network, fetchedAt: new Date().toISOString() };
    const temporary = new URL(`./coverageSnapshot.${randomUUID()}.tmp`, output);
    try {
      await writeFile(temporary, JSON.stringify(snapshot, null, 2) + "\n", {
        encoding: "utf8",
        flag: "wx",
      });
      await rename(temporary, output);
    } finally {
      await rm(temporary, { force: true });
    }

    const provinces = [...network.mapped, ...network.unmapped];
    const ports = provinces.reduce((total, province) => total + province.ports.length, 0);
    console.log(`Updated coverageSnapshot.json with ${network.mapped.length} map markers and ${ports} ports.`);
  } finally {
    hooks.deregister();
  }
}

try {
  if (process.argv.length > 3) throw new Error("Usage: npm run coverage:sync -- [backend origin]");
  await syncCoverage(process.argv[2]);
} catch (error) {
  console.error("Could not sync operations coverage:", error.message);
  process.exitCode = 1;
}
