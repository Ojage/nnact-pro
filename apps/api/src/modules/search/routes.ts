import type { FastifyInstance } from "fastify";
import { searchRoutes } from "./adapters/http/search.js";

/** Registers the search module's HTTP routes. Mounted by modules/index.ts. */
export async function searchModule(app: FastifyInstance) {
  await app.register(searchRoutes, { prefix: "/search" });
}
