import type { FastifyInstance } from "fastify";
import { growthInboundWebhookRoutes } from "./adapters/http/inbound-webhook.js";
import { growthDeliverabilityWebhookRoutes } from "./adapters/http/deliverability-webhook.js";
import { growthRoutes } from "./adapters/http/prospects.js";
import { growthCampaignRoutes } from "./adapters/http/campaigns.js";
import { growthIntelligenceRoutes } from "./adapters/http/intelligence.js";
import { growthConversationsRoutes } from "./adapters/http/conversations.js";
import { growthPipelineRoutes } from "./adapters/http/pipeline.js";
import { growthAnalyticsRoutes } from "./adapters/http/analytics.js";
import { growthImportRoutes } from "./adapters/http/import.js";
import { growthDiscoveryRoutes } from "./adapters/http/discovery.js";

/** Registers the growth module's HTTP routes. Mounted by modules/index.ts. */
export async function growthModule(app: FastifyInstance) {
  await app.register(growthInboundWebhookRoutes);
  await app.register(growthDeliverabilityWebhookRoutes);
  await app.register(growthRoutes, { prefix: "/growth" });
  await app.register(growthCampaignRoutes, { prefix: "/growth" });
  await app.register(growthIntelligenceRoutes, { prefix: "/growth" });
  await app.register(growthConversationsRoutes, { prefix: "/growth" });
  await app.register(growthPipelineRoutes, { prefix: "/growth" });
  await app.register(growthAnalyticsRoutes, { prefix: "/growth" });
  await app.register(growthImportRoutes, { prefix: "/growth" });
  await app.register(growthDiscoveryRoutes, { prefix: "/growth" });
}
