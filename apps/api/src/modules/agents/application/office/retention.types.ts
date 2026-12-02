export interface RetentionPolicy {
  /** Run steps and log lines. */
  telemetryDays: number;
  /** The change feed only needs to cover a reconnect gap. */
  eventHours: number;
  /** Heartbeats of processes that went away. */
  heartbeatDays: number;
}

export interface PurgeResult {
  steps: number;
  logs: number;
  events: number;
  heartbeats: number;
  skipped?: boolean;
}
