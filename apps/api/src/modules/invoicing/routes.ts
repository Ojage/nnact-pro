import type { FastifyInstance } from "fastify";
import { invoiceRoutes } from "./adapters/http/invoices.js";
import { stripeWebhookRoute } from "./adapters/http/stripe-webhook.js";

/** Registers the invoicing module's HTTP routes. Mounted by modules/index.ts. */
export async function invoicingModule(app: FastifyInstance) {
  await app.register(invoiceRoutes, { prefix: "/invoices" });
  await app.register(stripeWebhookRoute);
}
