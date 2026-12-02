export interface SendReplyInput {
  orgId: string;
  threadId: string;
  bodyText: string;
  subject?: string | null;
  sentByUserId: string;
  /** Overrides the thread subject; falls back to `Re: <original>`. */
  now?: Date;
}

export type SendReplyResult =
  | { status: "sent"; outboundMessageId: string }
  | { status: "duplicate"; outboundMessageId: string }
  | { status: "refused"; code: string; message: string };
