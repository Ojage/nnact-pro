import type { FastifyInstance } from "fastify";
import { customerRoutes } from "./adapters/http/customers.js";
import { equipmentRoutes } from "./adapters/http/equipment.js";

/** Registers the customers module's HTTP routes. Mounted by modules/index.ts. */
export async function customersModule(app: FastifyInstance) {
  await app.register(customerRoutes, { prefix: "/customers" });
  await app.register(equipmentRoutes, { prefix: "/equipment" });
}
