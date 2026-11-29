export interface LineLike {
  quantity: number;
  unitPrice: number; // cents (revenue side)
  unitCost?: number; // cents (cost side; optional so old callers unaffected)
}

// ── Discounts and taxes ────────────────────────────────────────────────────
// Pure money math only: settings-aware resolution lives in pricing.ts so this
// module stays dependency-free and unit-testable.
export type DiscountKind = "fixed" | "percent";

export interface SavedDiscountLike {
  id?: string;
  name?: string;
  type: DiscountKind;
  /** Fixed discounts: cents. Percent discounts: basis points (0–10000). */
  value: number;
}

export interface PricingTotals {
  subtotal: number;
  discountCents: number;
  taxableCents: number;
  taxCents: number;
  total: number;
}
