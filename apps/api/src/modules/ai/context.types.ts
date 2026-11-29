export interface BusinessContext {
  companyName: string;
  tagline: string | null;
  contactSummary: string;
  /** The org's configured services/categories, or the canonical NNACT Service Buckets. */
  servicesAndCategories: string[];
  /** Every NNACT Service Bucket with its services — always centered in the article. */
  serviceBuckets: string[];
  /** Valid places the business serves — content must only mention these. */
  serviceAreas: string[];
  specialization: string;
  fieldStorySummaries: string[];
  customerCount: number;
}

// ── Marketing knowledge (curated, trustworthy, evergreen) ─────────────────
export interface MarketingKnowledge {
  companyName: string;
  brandVoice: string;
  guarantees: string[];
  evergreenFacts: string[];
  audience: string;
}

// ── Media context (approved marketing assets only) ────────────────────────
export interface AiCandidateMedia {
  id: string;
  url: string;
  kind: "photo" | "gallery" | "logo";
  contentType: string;
  altText: string | null;
  usageCount: number;
  lastUsed: string | null;
  /** Which kind of automated post this asset was labelled for; null = any. */
  useFor: string | null;
  /** Free-form subject tags set by the operator in the gallery. */
  tags: string[];
}

export interface MediaContext {
  approved: AiCandidateMedia[];
  logoUrl: string | null;
  canGenerateImages: boolean;
}
