import type { MESSAGE_KINDS, MESSAGE_STATUSES } from "./message-send.js";
import type { EmailAttachment, SendResult } from "../adapters/email/mailer.js";
import type { messageLogs } from "@nnact/db";
import type { TemplateVariables } from "../domain/message-templates.js";

export type MessageKind = (typeof MESSAGE_KINDS)[number];

export type MessageStatus = (typeof MESSAGE_STATUSES)[number];

export interface DeliveryOutcome {
  ok: boolean;
  messageId?: string;
  error?: string;
}

export interface MessageLogDTO {
  id: string;
  kind: MessageKind;
  documentId: string;
  customerId: string;
  recipient: string;
  subject: string;
  body: string;
  status: MessageStatus;
  attempts: number;
  messageId: string | null;
  error: string | null;
  sentAt: string | null;
  lastAttemptAt: string | null;
  createdAt: string;
}

export interface MessageDelivery {
  orgId: string;
  kind: MessageKind;
  documentId: string;
  customerId: string;
  recipient: string;
  subject: string;
  body: string;
  /** Branded HTML body; falls back to a branded wrap of `body` when absent. */
  html?: string;
  /** Organization display name used by the fallback HTML frame's footer. */
  companyName?: string;
  /** Optional durable document attached to the email. */
  attachments?: EmailAttachment[];
  /** Injected for tests; defaults to the real SMTP mailer. */
  deliver?: () => Promise<SendResult | null>;
}

/** Retries a failed delivery on the same recipient/subject/body snapshot. */
export type AttachmentResolver = (log: typeof messageLogs.$inferSelect) => Promise<EmailAttachment[] | undefined>;

// ── Document email drafts ──
export type EmailDraft =
  | {
      ok: true;
      customerId: string;
      recipient: string;
      recipientName: string;
      subject: string;
      body: string;
      /** Branded HTML rendering of the email. */
      html: string;
      variables: TemplateVariables;
    }
  | { ok: false; statusCode: number; error: string };
