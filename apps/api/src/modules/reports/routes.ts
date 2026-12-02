import type { FastifyInstance } from "fastify";
import { reportRoutes } from "./adapters/http/reports.js";

/** Registers the reports module's HTTP routes. Mounted by modules/index.ts. */
export async function reportsModule(app: FastifyInstance) {
  await app.register(reportRoutes, { prefix: "/reports" });
}
