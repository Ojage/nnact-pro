import type { FastifyInstance } from "fastify";
import { diagnosticRoutes } from "./adapters/http/diagnostics.js";
import { diagnosticOfflineRoutes } from "./adapters/http/diagnostic-offline.js";
import { diagnosticOutputRoutes } from "./adapters/http/diagnostic-outputs.js";
import { repairBrainRoutes } from "./adapters/http/repair-brain.js";
import { repairBrainIntelligenceRoutes } from "./adapters/http/repair-brain-intelligence.js";

/** Registers the diagnostics module's HTTP routes. Mounted by modules/index.ts. */
export async function diagnosticsModule(app: FastifyInstance) {
  await app.register(diagnosticRoutes, { prefix: "/diagnostics" });
  await app.register(diagnosticOfflineRoutes, { prefix: "/diagnostics" });
  await app.register(diagnosticOutputRoutes, { prefix: "/diagnostics" });
  await app.register(repairBrainRoutes, { prefix: "/repair-brain" });
  await app.register(repairBrainIntelligenceRoutes, { prefix: "/repair-brain" });
}
