/**
 * `reply` is a response to someone who wrote to us, so it is permitted on the
 * same transport as opted-in marketing and is never subject to cold-approval
 * rules. It is kept as its own value so the send log distinguishes a staff
 * reply from a campaign step.
 */
export type MessagePurpose = "transactional" | "permission_marketing" | "cold_outreach" | "reply";

export type TransportId = "resend" | "cold_transport";

export interface ColdTransportConfig {
  host: string;
  port: number;
  secure: boolean;
  user: string;
  pass: string;
  from: string;
}
