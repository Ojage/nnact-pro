/**
 * Self-service onboarding: company registration, staff invitations and
 * setup progress (docs/adr/0062-onboarding-and-invitations.md).
 *
 * This file is the module's public API: other modules import from here,
 * never from its internal folders. Its HTTP routes live in routes.ts.
 */
export { markStep, onboardingState } from "./application/setup-progress.js";
