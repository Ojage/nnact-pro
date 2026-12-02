import type { GrowthContactDetailKind } from "@nnact/shared";

export interface ContactDraft {
  kind: GrowthContactDetailKind;
  value: string;
  label: string;
  source: string;
  sourceUrl: string;
}
