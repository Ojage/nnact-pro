import type { WalkthroughStep } from "@nnact/shared";
import type { SpotlightRect } from "./spotlight";

/**
 * Presentation stage for one active tour step.
 *
 * React Joyride (controlled, single-step, remounted per step) is the anchor
 * and floater: it scrolls the [data-tour] element into view, computes a
 * collision-safe placement through Floating UI and keeps the bubble pinned.
 * The tooltip itself is `TourTooltip` — pure shadcn primitives + design tokens.
 *
 * The engine stays the single source of truth. `hideOverlay` keeps the tour
 * non-blocking (the dim "hole" is our own pointer-events-none Spotlight), the
 * focus trap is disabled, and ESC is handled by the provider, so no Joyride
 * default swallows user control. Steps without a resolved anchor fall back to
 * the existing bottom-sheet coachmark so navigation/resolving/missing states
 * behave exactly as before.
 */
export type TourStepState = "found" | "targetless" | "pending" | "missing";

export interface TourStageProps {
  step: WalkthroughStep;
  state: TourStepState;
  rect: SpotlightRect | null;
  stepIndex: number;
  totalSteps: number;
  needsNavigation: boolean;
  blocked: boolean;
  fulfilled: boolean;
  routeLabel: string | null;
  onPrimary: () => void;
  onBack: () => void;
  onSkip: () => void;
  onClose: () => void;
  primaryLabel?: string;
}
