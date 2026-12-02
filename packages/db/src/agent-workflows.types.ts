import type { copilotSuggestions, paymentReminders, sourcingSuggestions, supplierContacts, supplierMessages, triageSuggestions } from "./agent-workflows.js";

export type SuggestionState = "shadow" | "shown" | "accepted" | "changed" | "ignored" | "rejected";

export type TriagePriority = "low" | "normal" | "high" | "urgent";

export type LikelyFault = { name: string; likelihood: number };

export type SourcingLine = {
  id: string;
  itemId: string;
  description: string;
  quantity: number;
  unit: string;
  unitPriceLowCents: number | null;
  unitPriceHighCents: number | null;
  lineLowCents: number | null;
  lineHighCents: number | null;
  supplierContactId: string | null;
  source: string;
  confidence: number;
  needsManualPrice: boolean;
  stale: boolean;
};

export type TriageSuggestion = typeof triageSuggestions.$inferSelect;

export type CopilotSuggestion = typeof copilotSuggestions.$inferSelect;

export type SourcingSuggestion = typeof sourcingSuggestions.$inferSelect;

export type SupplierContact = typeof supplierContacts.$inferSelect;

export type SupplierMessage = typeof supplierMessages.$inferSelect;

export type PaymentReminder = typeof paymentReminders.$inferSelect;
