import type { GrowthProspectSource } from "@nnact/shared";

export interface DiscoveryFitInput {
  sectorSlug?: string;
  city?: string;
  country?: string;
  industry?: string;
  equipmentNeeds?: string;
  companyName: string;
}

export interface DiscoveryFitResult {
  score: number;
  summary: string;
  evidence: { type: string; detail: string }[];
}

export interface CsvProspectRow {
  companyName: string;
  email?: string;
  phone?: string;
  city?: string;
  country?: string;
  industry?: string;
  equipmentNeeds?: string;
  sectorSlug?: string;
  websiteDomain?: string;
  contactLabel?: string;
  source?: GrowthProspectSource;
}
