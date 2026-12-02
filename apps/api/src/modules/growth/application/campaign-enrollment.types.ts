export interface ProspectSelectionRules {
  sectorSlug?: string;
  cities?: string[];
  minFitScore?: number;
  equipmentKeywords?: string[];
  excludeRejected?: boolean;
  limit?: number;
}
