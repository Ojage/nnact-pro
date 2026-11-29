export interface GrowthAnalyticsOverview {
  periodDays: number;
  sent: number;
  replied: number;
  meetings: number;
  opportunitiesOpen: number;
  won: number;
  suppressed: number;
  blocked: number;
  /** Drill-down: recipient ids with positive downstream signals. */
  qualifiedRecipientIds: string[];
  coldTransportNote: string;
}
