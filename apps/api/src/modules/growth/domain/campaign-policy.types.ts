/**
 * Includes REPLY for a staff reply to an inbound conversation. A reply is not a
 * campaign step, so it never reaches `assertCampaignSendable`; the value exists
 * on the outbound send log so a reply is never mistaken for a campaign send.
 */
export type CampaignPurpose = "COLD_OUTREACH" | "PERMISSION_MARKETING" | "EXISTING_CUSTOMER" | "REPLY";

export type CampaignStatus =
  | "DRAFT"
  | "RESEARCHING"
  | "READY_FOR_REVIEW"
  | "IN_REVIEW"
  | "APPROVED"
  | "SCHEDULED"
  | "RUNNING"
  | "PAUSED"
  | "COMPLETED"
  | "CANCELLED";

export interface CampaignLike {
  id: string;
  purpose: CampaignPurpose;
  status: CampaignStatus;
  approvedAt?: Date | string | null;
  approvedBy?: string | null;
}

export interface RecipientState {
  id: string;
  followUpsSent: number;
  repliedAt?: Date | string | null;
  optedOutAt?: Date | string | null;
  bouncedAt?: Date | string | null;
  meetingBookedAt?: Date | string | null;
  manuallyStoppedAt?: Date | string | null;
  convertedAt?: Date | string | null;
}
