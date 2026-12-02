import type { z } from "zod";
import type { supportEntitlementSchema } from "./license-keys.js";

export type SupportEntitlement = z.infer<typeof supportEntitlementSchema>;

export interface VerificationSuccess {
  valid: true;
  payload: SupportEntitlement;
  keyFingerprint: string;
}

export interface VerificationFailure {
  valid: false;
  reason: string;
  keyFingerprint?: string;
}

export type VerificationResult = VerificationSuccess | VerificationFailure;
