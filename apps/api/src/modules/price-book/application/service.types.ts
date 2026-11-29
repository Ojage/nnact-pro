export interface PricedLineInsert {
  orgId: string;
  proposalId: string;
  kind: "part" | "labor" | "transport" | "diagnostic";
  itemId: string | null;
  rateId: string | null;
  description: string;
  quantity: number;
  unit: string;
  unitPriceLowCents: number | null;
  unitPriceHighCents: number | null;
  lineLowCents: number | null;
  lineHighCents: number | null;
  confidence: number;
  source: { candidateId: string; source: "price_book_item" | "rate_table"; observationIds: string[]; note: string | null };
  needsManualPrice: boolean;
  stale: boolean;
}
