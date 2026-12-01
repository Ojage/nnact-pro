// Branch management rules shared by the API and the console.
export type { BranchDetailDTO, BranchStaffDTO, BranchSummaryDTO } from "./branch-management.types.js";

/** Branch codes: 2 to 12 letters, digits or dashes, stored upper-case (for example DLA-01). */
export function normalizeBranchCode(raw: string): string | null {
  const code = raw.trim().toUpperCase();
  return /^[A-Z0-9][A-Z0-9-]{1,11}$/.test(code) ? code : null;
}
