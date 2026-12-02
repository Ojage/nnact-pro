import type { businessRegistrations, organizationOnboarding, staffInvitations } from "./onboarding.js";

export type BusinessRegistration = typeof businessRegistrations.$inferSelect;

export type OrganizationOnboarding = typeof organizationOnboarding.$inferSelect;

export type StaffInvitation = typeof staffInvitations.$inferSelect;
