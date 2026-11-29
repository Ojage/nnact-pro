import type { FastifyInstance } from "fastify";
import { whatsappWebhookRoutes } from "./adapters/http/whatsapp-webhook.js";
import { agentRoutes, agentDraftRoutes } from "./adapters/http/draft-jobs.js";

/** Registers the intake module's HTTP routes. Mounted by modules/index.ts. */
export async function intakeModule(app: FastifyInstance) {
  await app.register(whatsappWebhookRoutes);
  await app.register(agentRoutes);
  await app.register(agentDraftRoutes);
}
