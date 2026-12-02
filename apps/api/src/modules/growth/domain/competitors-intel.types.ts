// Competitor discovery heuristics — foreign HVAC references are not local competitors.
export interface CompetitorSuggestion {
  name: string;
  websiteDomain: string;
  classification: "DIRECT_LOCAL" | "REGIONAL" | "INTERNATIONAL_REFERENCE" | "UNRELATED";
  reviewStatus: "SUGGESTED";
  geography?: string;
  evidenceSummary: string;
  sourceUrls: string[];
}
