import type { FastifyInstance } from "fastify";
import { syncRoutes } from "./adapters/http/sync.js";

/** Registers the sync module's HTTP routes. Mounted by modules/index.ts. */
export async function syncModule(app: FastifyInstance) {
  await app.register(syncRoutes);
}
