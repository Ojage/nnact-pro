export interface FunnelStage {
  stage: string;
  count: number;
  /** ISO date of earliest record in stage (approximate). */
  since?: string | null;
}
