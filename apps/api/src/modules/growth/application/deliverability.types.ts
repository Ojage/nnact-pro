export type DeliverabilityEventKind = "HARD_BOUNCE" | "COMPLAINT";

export interface NormalizedDeliverabilityEvent {
  provider: string;
  externalId: string;
  kind: DeliverabilityEventKind;
  /** The address that bounced or complained. */
  email: string;
  /** Free-text reason from the ESP, e.g. "550 5.1.1 user unknown". */
  reason?: string;
  /** Campaign the send belonged to, when the ESP reports it. */
  campaignId?: string | null;
  /** Soft bounces are retried by the ESP and must NOT suppress. */
  isPermanent: boolean;
}

export type DeliverabilityProcessResult =
  | { status: "duplicate" }
  | { status: "processed"; suppressed: boolean; recipientsStopped: number }
  | { status: "ignored"; reason: string };
