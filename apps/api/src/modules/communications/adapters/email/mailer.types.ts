export interface SmtpConfig {
  host: string;
  port: number;
  secure: boolean;
  user: string;
  pass: string;
  from: string;
}

export interface EmailAttachment {
  filename: string;
  content: Buffer;
  contentType: string;
}

export interface EmailMessage {
  to: string;
  subject: string;
  text: string;
  /** Optional branded HTML body; when absent clients fall back to `text`. */
  html?: string;
  attachments?: EmailAttachment[];
  /** Optional per-message "from". Defaults to the resolved SMTP_FROM sender. */
  from?: string;
}

export interface SendResult {
  messageId: string;
  accepted: string[];
}

/**
 * Email categories and their dedicated "from" senders. Each category falls
 * back to the category-specific SMTP_FROM_<CATEGORY> env var, then the
 * generic SMTP_FROM, then the SMTP user.
 */
export type EmailCategory = "security" | "billing" | "service" | "newsletter";
