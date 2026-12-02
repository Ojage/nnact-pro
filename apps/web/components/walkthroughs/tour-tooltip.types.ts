import type { WalkthroughStep } from "@nnact/shared";

/**
 * The tour bubble, rendered inside React Joyride's floater (Floating UI)
 * as a custom `tooltipComponent`. Decoration and layout come exclusively from
 * shadcn-style primitives + the app's design tokens; Joyride only positions,
 * re-flips, and scrolls the step into view.
 *
 * The engine drives navigation — the render props from Joyride's default
 * buttons (backProps/skipProps/primaryProps) are intentionally ignored and the
 * handlers below wire straight into the provider's step machine, so the
 * non-blocking and "no traps" invariants stay intact.
 */
/** Per-step extras the provider stashes on the Joyride step via `data`. */
export interface TourTooltipData {
  step: WalkthroughStep;
  handlers: {
    onPrimary: () => void;
    onBack: () => void;
    onSkip: () => void;
    onClose: () => void;
    blocked: boolean;
    fulfilled: boolean;
    primaryLabel?: string;
  };
}
