import type { FastifyInstance } from "fastify";
import { customerPortalModule } from "./customer-portal/routes.js";
import { customersModule } from "./customers/routes.js";
import { jobsModule } from "./jobs/routes.js";
import { invoicingModule } from "./invoicing/routes.js";
import { growthModule } from "./growth/routes.js";
import { intakeModule } from "./intake/routes.js";
import { agentsModule } from "./agents/routes.js";
import { organizationModule } from "./organization/routes.js";
import { priceBookModule } from "./price-book/routes.js";
import { estimatesModule } from "./estimates/routes.js";
import { marketingModule } from "./marketing/routes.js";
import { reportsModule } from "./reports/routes.js";
import { communicationsModule } from "./communications/routes.js";
import { documentsModule } from "./documents/routes.js";
import { syncModule } from "./sync/routes.js";
import { diagnosticsModule } from "./diagnostics/routes.js";
import { pluginsModule } from "./plugins/routes.js";
import { servicePlansModule } from "./service-plans/routes.js";
import { financeModule } from "./finance/routes.js";
import { aiModule } from "./ai/routes.js";
import { searchModule } from "./search/routes.js";
import { onboardingModule } from "./onboarding/routes.js";
import { environmentsModule } from "./environments/routes.js";
import { desktopModule } from "./desktop/routes.js";

/**
 * Registers every business module's routes under the caller's prefix.
 * server.ts mounts this once per API base path (versioned and legacy).
 */
export async function registerModules(app: FastifyInstance) {
  await app.register(customerPortalModule);
  await app.register(customersModule);
  await app.register(jobsModule);
  await app.register(invoicingModule);
  await app.register(growthModule);
  await app.register(intakeModule);
  await app.register(agentsModule);
  await app.register(organizationModule);
  await app.register(priceBookModule);
  await app.register(estimatesModule);
  await app.register(marketingModule);
  await app.register(reportsModule);
  await app.register(communicationsModule);
  await app.register(documentsModule);
  await app.register(syncModule);
  await app.register(diagnosticsModule);
  await app.register(pluginsModule);
  await app.register(servicePlansModule);
  await app.register(financeModule);
  await app.register(aiModule);
  await app.register(searchModule);
  await app.register(onboardingModule);
  await app.register(environmentsModule);
  await app.register(desktopModule);
}
