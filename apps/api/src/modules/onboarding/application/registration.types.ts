import type { RegistrationStatusDTO } from "@nnact/shared";
import type { StaffPerson } from "../../../platform/auth/staff-session.js";

export interface StartRegistrationInput {
  registrationKey: string;
  businessName: string;
  ownerName: string;
  phone: string;
  email?: string;
  password: string;
  locale: "en" | "fr";
  businessInfo: Record<string, unknown>;
}

export type RegistrationFailure = {
  ok: false;
  code: 400 | 403 | 404 | 409 | 410 | 429 | 503;
  error: string;
  errorCode: string;
};

export type StartRegistrationResult = { ok: true; created: boolean; status: RegistrationStatusDTO } | RegistrationFailure;

export type CompleteRegistrationResult =
  | {
      ok: true;
      person: StaffPerson;
      org: { id: string; publicId: string; name: string };
      branch: { publicId: string; name: string };
    }
  | RegistrationFailure;
