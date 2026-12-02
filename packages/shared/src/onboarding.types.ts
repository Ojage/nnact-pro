import type { EnvironmentKind } from "./sync.types.js";

export type OnboardingStepId =
  | "account"
  | "business_info"
  | "services"
  | "labour_rates"
  | "working_hours"
  | "service_areas"
  | "payment_methods"
  | "documents"
  | "team"
  | "branches"
  | "sandbox"
  | "import";

export interface OnboardingStepDTO {
  id: OnboardingStepId;
  status: "todo" | "done" | "skipped";
  at: string | null;
  label: { en: string; fr: string };
}

export interface OnboardingStateDTO {
  status: "in_progress" | "postponed" | "completed";
  steps: OnboardingStepDTO[];
  completedCount: number;
  totalCount: number;
}

export interface RegistrationStatusDTO {
  registrationId: string;
  status: "pending_verification" | "completed";
  channel: "phone" | "email" | "none";
  maskedTarget: string | null;
  /** Only outside production, when no SMS or email provider is configured. */
  devCode?: string;
  delivery?: "sent" | "failed" | "not_required";
}

export type InvitationState = "pending" | "accepted" | "revoked" | "expired";

export interface InvitationDTO {
  id: string;
  name: string | null;
  role: "owner" | "dispatcher" | "secretary" | "technician";
  channel: "email" | "phone";
  /** Masked for display. */
  contact: string;
  branchAccess: "all" | "specific";
  branchIds: string[];
  state: InvitationState;
  expiresAt: string;
  sendCount: number;
  lastSentAt: string;
  createdAt: string;
  acceptedAt: string | null;
}

export interface InvitationCreatedDTO {
  invitation: InvitationDTO;
  /** The join link, for the owner to share when no message could be sent. */
  acceptUrl: string;
  delivery: "sms" | "email" | "manual" | "simulated";
}

export interface InvitationPreviewDTO {
  orgName: string;
  role: InvitationDTO["role"];
  name: string | null;
  channel: "email" | "phone";
  contact: string;
  branchNames: string[];
  expiresAt: string;
  environment: EnvironmentKind;
  /** The contact already has an NNACT Pro account: accepting asks for its password. */
  existingAccount: boolean;
}
