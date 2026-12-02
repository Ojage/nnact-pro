// Send-time eligibility rules for the Growth & Outreach module.
//
// Every outbound message must pass through this module immediately before it is
// handed to a transport. It is deliberately pure and synchronous so the rules
// cannot be bypassed by a scheduler, a queued job, or a future send path: a
// caller either satisfies the predicate or receives a refusal.
//
// Three independent gates, all fail-closed:
//   1. Sender identity — only a real, verified, approved identity may send.
//      Identities are backed by an inbox the operator actually controls, so a
//      persona cannot be invented and activated from the UI.
//   2. Suppression — an opt-out or block stops the message at send time, not
//      merely at list-build time, so a queued or retried send cannot slip
//      through after an opt-out landed.
//   3. Follow-up eligibility — a thread stops after a reply, opt-out, bounce,
//      booked meeting, or manual stop.
export type SuppressionScope = "EMAIL" | "DOMAIN" | "PHONE" | "COMPANY";

export type SuppressionReason =
  | "OPT_OUT"
  | "HARD_BOUNCE"
  | "COMPLAINT"
  | "MANUAL_BLOCK"
  | "LEGAL_REQUEST"
  | "PREVIOUS_CUSTOMER_DO_NOT_CONTACT"
  | "OTHER";

export interface SuppressionEntry {
  scope: SuppressionScope;
  value: string;
  reason: SuppressionReason;
  createdAt: Date | string;
}

export type SenderVerificationState = "PENDING" | "VERIFIED" | "FAILED" | "REVOKED";

export interface SenderIdentity {
  id: string;
  /** Display name shown in the From header, e.g. "Dana Reeves". */
  displayName: string;
  /** The real inbox that must receive replies, e.g. "dana@nnact.com". */
  email: string;
  role: string;
  verificationState: SenderVerificationState;
  isActive: boolean;
  /** Operator approval for use on unsolicited (cold) mail. */
  coldApproved: boolean;
  approvedBy: string | null;
  approvedAt: Date | string | null;
}

export interface SuppressionTarget {
  email?: string | null;
  domain?: string | null;
  phone?: string | null;
  company?: string | null;
  /** Country calling code (e.g. "27") used to expand national phone numbers. */
  countryCallingCode?: string | null;
}

export type FollowUpStopReason =
  | "REPLIED"
  | "OPTED_OUT"
  | "HARD_BOUNCED"
  | "MEETING_BOOKED"
  | "MANUALLY_STOPPED"
  | "CONVERTED"
  | "FOLLOW_UP_LIMIT";

export interface FollowUpState {
  hasReplied: boolean;
  hasOptedOut: boolean;
  hasHardBounced: boolean;
  meetingBooked: boolean;
  manuallyStopped: boolean;
  converted: boolean;
  maxFollowUps: number;
  followUpsSent: number;
}
