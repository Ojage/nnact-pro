// Invitation texts in English and French. Pure: no sending here.
import type { InvitationMessageInput } from "./invitation-messages.types.js";
export type { InvitationMessageInput } from "./invitation-messages.types.js";

const ROLE_NAMES: Record<string, { en: string; fr: string }> = {
  owner: { en: "owner", fr: "propriétaire" },
  dispatcher: { en: "dispatcher", fr: "répartiteur" },
  secretary: { en: "secretary", fr: "secrétaire" },
  technician: { en: "technician", fr: "technicien" },
};

function roleName(role: string, locale: "en" | "fr"): string {
  return ROLE_NAMES[role]?.[locale] ?? role;
}

export function invitationSms(input: InvitationMessageInput): string {
  return input.locale === "fr"
    ? `${input.orgName} vous invite sur NNACT Pro comme ${roleName(input.role, "fr")}. Ouvrez ce lien pour créer votre compte (valable 7 jours) : ${input.url}`
    : `${input.orgName} invites you to NNACT Pro as ${roleName(input.role, "en")}. Open this link to set up your account (valid 7 days): ${input.url}`;
}

export function invitationEmail(input: InvitationMessageInput): { subject: string; text: string } {
  if (input.locale === "fr") {
    return {
      subject: `${input.orgName} vous invite sur NNACT Pro`,
      text: `Bonjour,\n\n${input.orgName} vous invite à rejoindre son équipe sur NNACT Pro comme ${roleName(input.role, "fr")}.\n\nCréez votre compte avec ce lien (valable 7 jours) :\n${input.url}\n\nSi vous n'attendiez pas cette invitation, ignorez ce message.`,
    };
  }
  return {
    subject: `${input.orgName} invites you to NNACT Pro`,
    text: `Hello,\n\n${input.orgName} invites you to join their team on NNACT Pro as ${roleName(input.role, "en")}.\n\nSet up your account with this link (valid 7 days):\n${input.url}\n\nIf you were not expecting this invitation, ignore this message.`,
  };
}
