import type { PRICE_BOOK_RATE_KINDS, PRICE_OBSERVATION_SOURCES, PRICE_OBSERVATION_STATUSES, QUOTE_LINE_KINDS, QUOTE_PROPOSAL_STATUSES, priceAliasesSchema, quoteProposalDraftSchema, receiptExtractionSchema } from "./price-book.js";
import type { z } from "zod";

export type PriceObservationSource = (typeof PRICE_OBSERVATION_SOURCES)[number];

export type PriceObservationStatus = (typeof PRICE_OBSERVATION_STATUSES)[number];

export type PriceBookRateKind = (typeof PRICE_BOOK_RATE_KINDS)[number];

export type QuoteLineKind = (typeof QUOTE_LINE_KINDS)[number];

export type QuoteProposalStatus = (typeof QUOTE_PROPOSAL_STATUSES)[number];

export type PriceAliases = z.infer<typeof priceAliasesSchema>;

export interface PriceBookCategoryDTO {
  id: string;
  orgId: string;
  name: string;
  freshnessDays: number;
  active: boolean;
  createdAt: string;
}

export interface PriceBookItemDTO {
  id: string;
  orgId: string;
  categoryId: string;
  canonicalName: string;
  unit: string;
  aliases: PriceAliases;
  catalogItemId: string | null;
  suggested: boolean;
  active: boolean;
  createdAt: string;
}

export interface PriceObservationDTO {
  id: string;
  orgId: string;
  itemId: string;
  amountCents: number;
  shopName: string | null;
  area: string | null;
  source: PriceObservationSource;
  status: PriceObservationStatus;
  observedAt: string;
  jobId: string | null;
  recordedBy: string | null;
  confidence: number;
  receiptMediaRef: string | null;
  createdAt: string;
}

export interface PriceBookRateDTO {
  id: string;
  orgId: string;
  kind: PriceBookRateKind;
  key: string;
  amountCents: number;
  active: boolean;
  createdAt: string;
}

export interface PriceRangeDTO {
  lowCents: number | null;
  highCents: number | null;
  weightedCents: number | null;
  confidence: number;
  basis: "none" | "fresh" | "stale" | "sparse";
  observationCount: number;
}

export interface PricedCandidateDTO {
  itemId: string | null;
  rateId: string | null;
  kind: QuoteLineKind;
  name: string;
  unit: string;
  range: PriceRangeDTO;
  aliases: PriceAliases;
  observationIds: string[];
}

export interface QuoteLineSourceDTO {
  candidateId: string;
  source: "price_book_item" | "rate_table";
  observationIds: string[];
  note: string | null;
}

export interface QuoteProposalLineDTO {
  id: string;
  proposalId: string;
  kind: QuoteLineKind;
  itemId: string | null;
  rateId: string | null;
  description: string;
  quantity: number;
  unit: string;
  unitPriceLowCents: number | null;
  unitPriceHighCents: number | null;
  lineLowCents: number | null;
  lineHighCents: number | null;
  finalUnitPriceCents: number | null;
  confidence: number;
  source: QuoteLineSourceDTO;
  needsManualPrice: boolean;
  stale: boolean;
  createdAt: string;
}

export interface QuoteProposalDTO {
  id: string;
  orgId: string;
  jobId: string;
  status: QuoteProposalStatus;
  agentRunId: string | null;
  lowCents: number | null;
  highCents: number | null;
  confidence: number;
  assumptions: string[];
  missingInformation: string[];
  model: string | null;
  reviewedBy: string | null;
  reviewedAt: string | null;
  createdAt: string;
  lines: QuoteProposalLineDTO[];
}

export type ReceiptExtraction = z.infer<typeof receiptExtractionSchema>;

export type QuoteProposalDraft = z.infer<typeof quoteProposalDraftSchema>;

export interface HistoricalImportRow {
  sourceTable: "expenses" | "supplier_bill_lines" | "line_items" | "estimate_option_line_items" | "invoice_line_items" | "part_procurement_records";
  sourceId: string;
  description: string;
  amountCents: number;
  observedAt: string;
  shopName: string | null;
  matchedItemId: string | null;
  suggestedName: string;
}

export interface HistoricalImportReport {
  dryRun: boolean;
  scanned: number;
  mapped: number;
  unmapped: number;
  unmappedShare: number;
  coverageShare: number;
  zeroOrMissingPrice: number;
  samples: HistoricalImportRow[];
  inserted: number;
}
