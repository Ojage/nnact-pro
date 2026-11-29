import type { FastifyInstance } from "fastify";
import { servicePlanRoutes } from "./adapters/http/service-plans.js";
import { serviceAgreementRoutes } from "./adapters/http/service-agreements.js";
import { serviceVisitRoutes } from "./adapters/http/service-visits.js";

/** Registers the service-plans module's HTTP routes. Mounted by modules/index.ts. */
export async function servicePlansModule(app: FastifyInstance) {
  await app.register(servicePlanRoutes, { prefix: "/service-plans" });
  await app.register(serviceAgreementRoutes, { prefix: "/service-agreements" });
  await app.register(serviceVisitRoutes, { prefix: "/service-visits" });
}
