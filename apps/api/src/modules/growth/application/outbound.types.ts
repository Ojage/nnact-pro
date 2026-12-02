export interface RunCampaignInput {
  orgId: string;
  campaignId: string;
  /** Maximum recipients to process in this run. */
  limit?: number;
  /** Injected for testing the quiet-hours and delay rules. */
  now?: Date;
}

export interface SendOutcome {
  recipientId: string;
  stepNumber: number;
  status: "SENT" | "SUPPRESSED" | "BLOCKED" | "SKIPPED" | "FAILED" | "DUPLICATE" | "NOT_DUE";
  reason?: string;
}
