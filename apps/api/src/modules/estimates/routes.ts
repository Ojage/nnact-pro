import type { FastifyInstance } from "fastify";
import { estimateRoutes } from "./adapters/http/estimates.js";

/** Registers the estimates module's HTTP routes. Mounted by modules/index.ts. */
export async function estimatesModule(app: FastifyInstance) {
  await app.register(estimateRoutes, { prefix: "/estimates" });
}
