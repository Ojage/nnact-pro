import type { FAQ_CATEGORIES } from "./faq-data";

// The staff FAQ, kept as data so it can be searched, filtered and unit-tested
// without rendering.
//
// Every answer here is written against verified behaviour. If an answer names a
// limit, a gate or a side effect, that was confirmed in the code that enforces
// it — not inferred from a label. Where the product deliberately refuses to do
// something, the answer says so rather than describing an idealised flow.
export interface FaqEntry {
  id: string;
  category: FaqCategory;
  question: string;
  /** Plain prose. Concrete: names the screen, the gate, or the reason. */
  answer: string;
}

export type FaqCategory = (typeof FAQ_CATEGORIES)[number];

export interface FaqCategorySummary {
  category: FaqCategory;
  count: number;
  /** Anchor id on the page, matching the category heading. */
  anchor: string;
}
