import type { FastifyInstance } from "fastify";
import { customerAuthRoutes } from "./adapters/http/customer-auth.js";
import { customerPortalRoutes } from "./adapters/http/customer-portal.js";
import { portalRoutes } from "./adapters/http/portal-links.js";

/** Registers the customer-portal module's HTTP routes. Mounted by modules/index.ts. */
export async function customerPortalModule(app: FastifyInstance) {
  await app.register(customerAuthRoutes, { prefix: "/customer-auth" });
  await app.register(customerPortalRoutes, { prefix: "/customer-auth" });
  await app.register(portalRoutes, { prefix: "/portal" });
}
