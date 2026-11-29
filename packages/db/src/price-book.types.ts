import type { priceBookCategories, priceBookItems, priceBookRates, priceObservations, quoteProposalLines, quoteProposals } from "./price-book.js";

export type PriceBookCategory = typeof priceBookCategories.$inferSelect;

export type PriceBookItem = typeof priceBookItems.$inferSelect;

export type PriceObservation = typeof priceObservations.$inferSelect;

export type PriceBookRate = typeof priceBookRates.$inferSelect;

export type QuoteProposal = typeof quoteProposals.$inferSelect;

export type QuoteProposalLine = typeof quoteProposalLines.$inferSelect;
