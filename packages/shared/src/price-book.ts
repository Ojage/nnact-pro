import { z } from "zod";
export type { HistoricalImportReport, HistoricalImportRow, PriceAliases, PriceBookCategoryDTO, PriceBookItemDTO, PriceBookRateDTO, PriceBookRateKind, PriceObservationDTO, PriceObservationSource, PriceObservationStatus, PriceRangeDTO, PricedCandidateDTO, QuoteLineKind, QuoteLineSourceDTO, QuoteProposalDTO, QuoteProposalDraft, QuoteProposalLineDTO, QuoteProposalStatus, ReceiptExtraction } from "./price-book.types.js";

export const PRICE_OBSERVATION_SOURCES = ["receipt", "manual", "historical"] as const;

export const PRICE_OBSERVATION_STATUSES = ["pending", "confirmed"] as const;

export const PRICE_BOOK_RATE_KINDS = ["labor", "transport", "diagnostic"] as const;

export const QUOTE_LINE_KINDS = ["part", "labor", "transport", "diagnostic"] as const;

export const QUOTE_PROPOSAL_STATUSES = ["draft", "approved", "rejected", "superseded"] as const;

/** XAF is stored in integer cents everywhere in NNACT; zero is "no price". */
export const PRICE_BOOK_DEFAULT_FRESHNESS_DAYS = 30;
export const PRICE_BOOK_MIN_CONFIDENCE = 0;
export const PRICE_BOOK_MAX_CONFIDENCE = 100;
/** Historical prices are never treated as fresh, however old the source row is. */
export const HISTORICAL_CONFIDENCE_CAP = 35;

export const priceAliasesSchema = z.object({
  en: z.array(z.string().trim().min(1).max(200)).max(30).default([]),
  fr: z.array(z.string().trim().min(1).max(200)).max(30).default([]),
});

/** Receipt vision output. Prices are copied from the image, never inferred. */
export const receiptLineSchema = z.object({
  name: z.string().trim().min(1).max(200),
  quantity: z.number().int().positive().max(1000).default(1),
  unitPriceCents: z.number().int().nonnegative().max(100_000_000).nullable(),
  unit: z.string().trim().max(40).nullable().optional(),
});

export const receiptExtractionSchema = z.object({
  shopName: z.string().trim().max(160).nullable().default(null),
  area: z.string().trim().max(160).nullable().default(null),
  lines: z.array(receiptLineSchema).max(40).default([]),
  notes: z.string().trim().max(300).nullable().default(null),
});

/**
 * Quoting model contract: the model selects candidate ids and quantities only.
 * It never supplies a price, so a hallucinated price has nowhere to enter.
 */
export const quoteLineSelectionSchema = z.object({
  candidateId: z.string().uuid(),
  kind: z.enum(QUOTE_LINE_KINDS),
  quantity: z.number().int().positive().max(1000),
  reason: z.string().trim().max(300).default(""),
  needsManualPrice: z.boolean().default(false),
});

export const quoteProposalDraftSchema = z.object({
  lines: z.array(quoteLineSelectionSchema).min(1).max(30),
  assumptions: z.array(z.string().trim().min(1).max(300)).max(10).default([]),
  missingInformation: z.array(z.string().trim().min(1).max(300)).max(10).default([]),
  confidence: z.number().min(0).max(1),
  diagnosticVisitRecommended: z.boolean().default(false),
});

