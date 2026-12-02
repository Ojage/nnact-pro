import type { DemoTab, StoryStepId } from "./hero-data.types";

export interface HeroDemoProps {
  step: StoryStepId;
  /** True when the visitor paused the demo: automatic beats stop where they are. */
  paused: boolean;
  /** True when the visitor prefers reduced motion: every step shows its final state. */
  reducedMotion: boolean;
}

export type SyncState = "none" | "local" | "syncing" | "synced";

export interface DemoState {
  requestArrived: boolean;
  assigned: boolean;
  sync: SyncState;
  paid: boolean;
}

export interface DemoTabsProps {
  tab: DemoTab;
  onChange: (tab: DemoTab) => void;
  idPrefix: string;
}
