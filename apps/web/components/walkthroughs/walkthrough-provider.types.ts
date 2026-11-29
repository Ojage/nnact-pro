import type { WalkthroughProgressMap, WalkthroughRole } from "@nnact/shared";

export interface WalkthroughContextValue {
  progress: WalkthroughProgressMap;
  canRun: (tourId: string) => boolean;
  isCompleted: (tourId: string) => boolean;
  isInProgress: (tourId: string) => boolean;
  startTour: (tourId: string, opts?: { resume?: boolean }) => void;
  restartTour: (tourId: string) => void;
  openLearn: () => void;
  closeLearn: () => void;
  learnOpen: boolean;
  activeTourId: string | null;
  role?: WalkthroughRole;
}

export type ResolvedTarget =
  | { state: "pending" }
  | { state: "targetless" }
  | { state: "missing" }
  | { state: "found"; el: HTMLElement };
