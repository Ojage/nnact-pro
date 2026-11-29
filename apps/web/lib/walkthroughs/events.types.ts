import type { WalkthroughStep } from "@nnact/shared";

export interface WalkthroughAnalyticEvent {
  kind:
    | "tour_started"
    | "tour_resumed"
    | "tour_step"
    | "tour_completed"
    | "tour_skipped"
    | "tour_closed"
    | "tour_restarted"
    | "action_fulfilled"
    | "target_missing"
    | "target_timeout";
  tourId: string;
  stepIndex?: number;
  stepKind?: WalkthroughStep["kind"];
  route?: string;
  at: string;
}
