import type { FastifyInstance } from "fastify";
import { agentPlatformRoutes } from "./adapters/http/platform.js";
import { agentOfficeRoutes } from "./adapters/http/office.js";
import { agentDispatchRoutes } from "./adapters/http/dispatch.js";
import { agentPricebookRoutes } from "./adapters/http/pricebook.js";
import { agentTriageRoutes } from "./adapters/http/triage.js";
import { agentCopilotRoutes } from "./adapters/http/copilot.js";
import { agentSourcingRoutes } from "./adapters/http/sourcing.js";
import { agentPaymentRoutes } from "./adapters/http/payments.js";
import { agentAdminRoutes } from "./adapters/http/admin.js";
import { agentQuoteRoutes, quoteApprovalRoutes } from "./adapters/http/quotes.js";

/** Registers the agents module's HTTP routes. Mounted by modules/index.ts. */
export async function agentsModule(app: FastifyInstance) {
  await app.register(agentPlatformRoutes, { prefix: "/agent/platform" });
  await app.register(agentOfficeRoutes, { prefix: "/agent-office" });
  await app.register(agentDispatchRoutes);
  await app.register(agentPricebookRoutes);
  await app.register(agentTriageRoutes);
  await app.register(agentCopilotRoutes);
  await app.register(agentSourcingRoutes);
  await app.register(agentPaymentRoutes);
  await app.register(agentAdminRoutes, { prefix: "/agents" });
  await app.register(agentQuoteRoutes);
  await app.register(quoteApprovalRoutes);
}
