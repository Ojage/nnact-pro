export interface AutopilotCycleResult {
  cycleId: string;
  mode: string;
  decisions: number;
  coldBlocked: boolean;
  /** Populated only in AUTOPILOT mode, where the cycle dispatches sends. */
  dispatched: {
    ranCampaigns: number;
    sent: number;
    suppressed: number;
    blocked: number;
    skipped: number;
    failed: number;
  } | null;
  refusals: { campaignId: string; code: string; message: string }[];
  message: string;
}
