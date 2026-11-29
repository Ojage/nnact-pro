export interface SchedulerResult {
  ranCampaigns: number;
  sent: number;
  suppressed: number;
  blocked: number;
  skipped: number;
  failed: number;
  /** Campaigns that were due but refused, with the reason. */
  refusals: { campaignId: string; code: string; message: string }[];
  /** True when another replica held the lock and this tick did nothing. */
  lockUnavailable: boolean;
}

export interface TickOptions {
  /** Per-campaign recipient budget for this tick. */
  limit?: number;
  now?: Date;
  /** Maximum campaigns to process in one tick. */
  maxCampaigns?: number;
}

export interface StartedScheduler {
  stop: () => void;
}
