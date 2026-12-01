import type { FastifyInstance } from "fastify";
import { invitationRoutes } from "./adapters/http/invitations.js";
import { registrationRoutes } from "./adapters/http/registrations.js";
import { setupRoutes } from "./adapters/http/setup.js";
import { guidedSetupRoutes } from "./adapters/http/guided-setup.js";

/** Registers the onboarding module's HTTP routes. Mounted by modules/index.ts. */
export async function onboardingModule(app: FastifyInstance) {
  await app.register(registrationRoutes);
  await app.register(invitationRoutes);
  await app.register(setupRoutes);
  await app.register(guidedSetupRoutes);
}
