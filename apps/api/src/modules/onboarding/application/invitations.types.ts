import type { InvitationCreatedDTO, InvitationDTO, InvitationPreviewDTO } from "@nnact/shared";
import type { StaffPerson } from "../../../platform/auth/staff-session.js";

export interface InviteActor {
  orgId: string;
  userId: string;
  role: string;
}

export interface CreateInvitationInput {
  name?: string;
  role: "dispatcher" | "secretary" | "technician";
  email?: string;
  phone?: string;
  branchAccess: "all" | "specific";
  /** Branch public ids. */
  branchIds: string[];
  locale: "en" | "fr";
}

export interface AcceptInvitationInput {
  token: string;
  name?: string;
  password: string;
  email?: string;
}

export type InvitationFailure = { ok: false; code: 400 | 403 | 404 | 409 | 410; error: string; errorCode: string };

export type CreateInvitationResult = ({ ok: true } & InvitationCreatedDTO) | InvitationFailure;

export type InvitationListResult = InvitationDTO[];

export type PreviewInvitationResult = ({ ok: true } & InvitationPreviewDTO) | InvitationFailure;

export type AcceptInvitationResult = { ok: true; person: StaffPerson } | InvitationFailure;
