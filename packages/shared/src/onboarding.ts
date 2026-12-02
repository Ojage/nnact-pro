// Onboarding rules shared by the API and the apps: contact masking,
// placeholder emails for phone-only accounts, invitation state and the
// guided-setup checklist. Pure functions only.
import type { InvitationState, OnboardingStepId } from "./onboarding.types.js";
export type {
  InvitationCreatedDTO,
  InvitationDTO,
  InvitationPreviewDTO,
  InvitationState,
  OnboardingStateDTO,
  OnboardingStepDTO,
  OnboardingStepId,
  RegistrationStatusDTO,
} from "./onboarding.types.js";

/** Reserved domain (RFC 2606): an address here can never receive mail. */
export const PLACEHOLDER_EMAIL_DOMAIN = "phone-only.invalid";

/** Users need an email column value; phone-only accounts get one that can never receive mail. */
export function placeholderEmailForPhone(normalizedPhone: string): string {
  return `p${normalizedPhone.replace(/\D/g, "")}@${PLACEHOLDER_EMAIL_DOMAIN}`;
}

export function isPlaceholderEmail(email: string | null | undefined): boolean {
  return Boolean(email && email.toLowerCase().endsWith(`@${PLACEHOLDER_EMAIL_DOMAIN}`));
}

/** International phone: 8 to 15 digits after normalization. */
export function isPlausiblePhone(normalized: string): boolean {
  return /^\d{8,15}$/.test(normalized);
}

export function maskPhone(phone: string): string {
  const digits = phone.replace(/\D/g, "");
  if (digits.length < 6) return "•••";
  return `+${digits.slice(0, 3)} ••• •• ${digits.slice(-3)}`;
}

export function maskEmail(email: string): string {
  const [local = "", domain = ""] = email.split("@");
  if (!domain) return "•••";
  return `${local.slice(0, 1)}•••@${domain}`;
}

export function invitationState(status: "pending" | "accepted" | "revoked", expiresAt: Date | string, now: Date = new Date()): InvitationState {
  if (status !== "pending") return status;
  return new Date(expiresAt).getTime() <= now.getTime() ? "expired" : "pending";
}

export const INVITATION_TTL_DAYS = 7;

export const ONBOARDING_STEPS: ReadonlyArray<{ id: OnboardingStepId; label: { en: string; fr: string } }> = [
  { id: "account", label: { en: "Create your account", fr: "Créer votre compte" } },
  { id: "business_info", label: { en: "Business information", fr: "Informations de l'entreprise" } },
  { id: "services", label: { en: "Services you offer", fr: "Services proposés" } },
  { id: "labour_rates", label: { en: "Labour rates", fr: "Tarifs de main-d'œuvre" } },
  { id: "working_hours", label: { en: "Working hours", fr: "Heures de travail" } },
  { id: "service_areas", label: { en: "Service areas", fr: "Zones d'intervention" } },
  { id: "payment_methods", label: { en: "Payment methods", fr: "Moyens de paiement" } },
  { id: "documents", label: { en: "Invoice and estimate settings", fr: "Factures et devis" } },
  { id: "team", label: { en: "Invite your team", fr: "Inviter votre équipe" } },
  { id: "branches", label: { en: "Branches", fr: "Agences" } },
  { id: "sandbox", label: { en: "Practise in the sandbox", fr: "S'entraîner dans le bac à sable" } },
  { id: "import", label: { en: "Import your records", fr: "Importer vos données" } },
];

export function isOnboardingStepId(value: unknown): value is OnboardingStepId {
  return typeof value === "string" && ONBOARDING_STEPS.some((step) => step.id === value);
}
