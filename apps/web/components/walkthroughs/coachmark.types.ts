/**
 * The tour bubble. Non-modal by design (the spotlight never blocks clicks, and
 * this panel only owns its own surface), it behaves like a dialog for screen
 * readers and ESC, and collapses into a bottom sheet on narrow viewports so a
 * coachmark never hides the very element it explains at 320–430px.
 */
export type CoachmarkMode = "tooltip" | "sheet";

export interface PanelPosition {
  mode: CoachmarkMode;
  top?: number;
  left?: number;
  /** CSS alignment hook for the arrow; unused for the sheet mode. */
  align?: "start" | "center" | "end";
}
