import type { TransportId } from "../domain/transport-policy.js";
import type { SenderIdentity } from "../domain/send-policy.js";

export interface SendGrowthEmailInput {
  orgId: string;
  toEmail: string;
  subject: string;
  bodyText: string;
  bodyHtml?: string | null;
  transport: TransportId;
  senderIdentity: SenderIdentity | null;
  replyTo?: string;
}

export type SendGrowthEmailResult =
  | { ok: true; providerMessageId: string }
  | { ok: false; error: string };
