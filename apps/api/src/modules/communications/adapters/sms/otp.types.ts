export type OtpPurpose = "login" | "password_reset" | "registration";

export interface OtpRequestResult {
  sent: boolean;
  /** Only populated in non-production when the delivery channel is unconfigured. */
  devCode?: string;
}

export interface OtpVerificationResult {
  ok: boolean;
  reason?: "expired" | "too_many_attempts" | "not_found" | "invalid";
}
