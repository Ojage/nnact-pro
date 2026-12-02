import type { FastifyInstance } from "fastify";
import { environmentRoutes } from "./adapters/http/environments.js";

/** Registers the environments module's HTTP routes. Mounted by modules/index.ts. */
export async function environmentsModule(app: FastifyInstance) {
  await app.register(environmentRoutes);
}
