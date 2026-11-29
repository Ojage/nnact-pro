/* ----- Render-prop API (demo style): slots + Slot ----- */
export interface SlotProps {
  char: string | null;
  placeholderChar?: string | null;
  isActive: boolean;
  hasFakeCaret: boolean;
}
