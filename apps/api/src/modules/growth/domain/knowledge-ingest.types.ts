import type { GrowthKnowledgeCategory, GrowthKnowledgeProvenance, GrowthKnowledgeStatus } from "@nnact/shared";

export interface ExtractedFactProposal {
  factKey: string;
  category: GrowthKnowledgeCategory;
  subject: string;
  supportingPassage?: string;
  sourceType: "WEBSITE" | "INTERNAL_DOCUMENT" | "AI_INFERENCE";
  sourceUrl?: string;
  sourceTitle?: string;
  confidence: number;
  provenance: GrowthKnowledgeProvenance;
  status: GrowthKnowledgeStatus;
}

export interface WebsiteIngestResult {
  pagesFetched: number;
  proposals: ExtractedFactProposal[];
  missingCategories: GrowthKnowledgeCategory[];
  error?: string;
}
