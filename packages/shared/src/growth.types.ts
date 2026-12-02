import type { GROWTH_AUTOPILOT_MODES, GROWTH_CAMPAIGN_PURPOSE, GROWTH_CAMPAIGN_STATUS, GROWTH_COMPETITOR_CLASSIFICATION, GROWTH_COMPETITOR_REVIEW_STATUS, GROWTH_CONTACT_DETAIL_KIND, GROWTH_DUPLICATE_FIELDS, GROWTH_INBOX_VIEWS, GROWTH_INGEST_STATUS, GROWTH_KNOWLEDGE_CATEGORY, GROWTH_KNOWLEDGE_PROVENANCE, GROWTH_KNOWLEDGE_SOURCE_TYPE, GROWTH_KNOWLEDGE_STATUS, GROWTH_OPPORTUNITY_STAGES, GROWTH_OUTBOUND_STATUS, GROWTH_PROSPECT_LIFECYCLE, GROWTH_PROSPECT_SOURCE, GROWTH_RECIPIENT_STATUS, GROWTH_REPLY_INTENTS, GROWTH_SENDER_VERIFICATION_STATE, GROWTH_SUPPRESSION_REASON, GROWTH_SUPPRESSION_SCOPE } from "./growth.js";

export type GrowthProspectLifecycle = (typeof GROWTH_PROSPECT_LIFECYCLE)[number];

export type GrowthProspectSource = (typeof GROWTH_PROSPECT_SOURCE)[number];

export type GrowthContactDetailKind = (typeof GROWTH_CONTACT_DETAIL_KIND)[number];

export type GrowthSenderVerificationState = (typeof GROWTH_SENDER_VERIFICATION_STATE)[number];

export type GrowthSuppressionScope = (typeof GROWTH_SUPPRESSION_SCOPE)[number];

export type GrowthSuppressionReason = (typeof GROWTH_SUPPRESSION_REASON)[number];

export interface GrowthContactDetailDTO {
  id: string;
  prospectId: string;
  kind: GrowthContactDetailKind;
  label?: string | null;
  /** Value exactly as recorded, for display and audit. */
  value: string;
  isPrimary: boolean;
  /** Where this detail came from, e.g. "company website", "trade directory". */
  source?: string | null;
  sourceUrl?: string | null;
  /** When the detail was captured or last confirmed. */
  sourceDate?: string | null;
  createdAt: string;
}

export interface GrowthProspectDTO {
  id: string;
  companyName: string;
  websiteDomain?: string | null;
  industry?: string | null;
  city?: string | null;
  region?: string | null;
  country?: string | null;
  equipmentNeeds?: string | null;
  lifecycle: GrowthProspectLifecycle;
  source: GrowthProspectSource;
  sourceDetail?: string | null;
  notes?: string | null;
  assignedTo?: string | null;
  linkedCustomerId?: string | null;
  /** Set when this prospect was merged into another record. */
  mergedIntoId?: string | null;
  verifiedAt?: string | null;
  lastContactedAt?: string | null;
  contacts?: GrowthContactDetailDTO[];
  createdAt: string;
  updatedAt: string;
}

export interface GrowthSenderIdentityDTO {
  id: string;
  displayName: string;
  /** The real sending/receiving inbox. */
  email: string;
  replyToEmail?: string | null;
  roleTitle?: string | null;
  verificationState: GrowthSenderVerificationState;
  verificationMethod?: string | null;
  verifiedAt?: string | null;
  /** Whether an owner approved this identity for cold outreach. */
  coldApproved: boolean;
  coldApprovedAt?: string | null;
  isActive: boolean;
  isDefault: boolean;
  createdAt: string;
}

export interface GrowthSuppressionDTO {
  id: string;
  scope: GrowthSuppressionScope;
  /** Value as recorded. */
  value: string;
  reason: GrowthSuppressionReason;
  note?: string | null;
  createdAt: string;
}

/** Result of the duplicate check run before a prospect is created. */
export interface GrowthDuplicateMatchDTO {
  /** Id of the existing prospect that matched. */
  id: string;
  companyName: string;
  websiteDomain?: string | null;
  /** Which normalized field matched, e.g. "EMAIL", "DOMAIN", "PHONE", "COMPANY". */
  matchedOn: GrowthDuplicateField;
  /** 0–100; higher is stronger evidence that both records are the same entity. */
  score: number;
}

export type GrowthDuplicateField = (typeof GROWTH_DUPLICATE_FIELDS)[number];

export type GrowthCampaignPurpose = (typeof GROWTH_CAMPAIGN_PURPOSE)[number];

export type GrowthCampaignStatus = (typeof GROWTH_CAMPAIGN_STATUS)[number];

export type GrowthRecipientStatus = (typeof GROWTH_RECIPIENT_STATUS)[number];

export type GrowthOutboundStatus = (typeof GROWTH_OUTBOUND_STATUS)[number];

export type GrowthKnowledgeSourceType = (typeof GROWTH_KNOWLEDGE_SOURCE_TYPE)[number];

export type GrowthKnowledgeStatus = (typeof GROWTH_KNOWLEDGE_STATUS)[number];

export type GrowthKnowledgeProvenance = (typeof GROWTH_KNOWLEDGE_PROVENANCE)[number];

export type GrowthKnowledgeCategory = (typeof GROWTH_KNOWLEDGE_CATEGORY)[number];

export type GrowthIngestStatus = (typeof GROWTH_INGEST_STATUS)[number];

export interface GrowthKnowledgeFactDTO {
  id: string;
  factKey: string;
  category: GrowthKnowledgeCategory;
  subject: string;
  supportingPassage?: string | null;
  sourceType: GrowthKnowledgeSourceType;
  sourceUrl?: string | null;
  sourceDocumentId?: string | null;
  sourceTitle?: string | null;
  extractedAt?: string | null;
  /** 0–100 confidence that the passage supports the subject. */
  confidence: number;
  provenance: GrowthKnowledgeProvenance;
  status: GrowthKnowledgeStatus;
  manuallyCorrected: boolean;
  approvedAt?: string | null;
  rejectedReason?: string | null;
  lastReviewedAt?: string | null;
  contradictionGroup?: string | null;
  createdAt: string;
  updatedAt: string;
}

export interface GrowthKnowledgeIngestRunDTO {
  id: string;
  sourceType: string;
  sourceUrl?: string | null;
  sourceTitle?: string | null;
  status: GrowthIngestStatus;
  extractor: string;
  factsSeen: number;
  factsCreated: number;
  factsSkipped: number;
  missingCategories: string[];
  error?: string | null;
  startedAt: string;
  finishedAt?: string | null;
}

export type GrowthCompetitorClassification = (typeof GROWTH_COMPETITOR_CLASSIFICATION)[number];

export type GrowthCompetitorReviewStatus = (typeof GROWTH_COMPETITOR_REVIEW_STATUS)[number];

export interface GrowthCompetitorDTO {
  id: string;
  name: string;
  websiteDomain?: string | null;
  classification: GrowthCompetitorClassification;
  reviewStatus: GrowthCompetitorReviewStatus;
  geography?: string | null;
  services?: string | null;
  targetCustomers?: string | null;
  positioning?: string | null;
  visibleOffers?: string | null;
  evidenceSummary?: string | null;
  sourceUrls: string[];
  reviewNotes?: string | null;
  createdAt: string;
  updatedAt: string;
}

export interface GrowthSectorDTO {
  id: string;
  slug: string;
  name: string;
  isActive: boolean;
  pinned: boolean;
  excluded: boolean;
  paused: boolean;
  services: string[];
  equipmentTypes: string[];
  hypotheses: { text: string; supported: boolean; evidenceIds?: string[] }[];
  decisionMakers?: string | null;
  prospectCriteria?: string | null;
  offerTemplate?: string | null;
  callToAction?: string | null;
  allocationWeight: number;
  manualAllocationOverride?: number | null;
  minSampleSize: number;
  observationDays: number;
  createdAt: string;
  updatedAt: string;
}

export type GrowthAutopilotMode = (typeof GROWTH_AUTOPILOT_MODES)[number];

export interface GrowthAutopilotSettingsDTO {
  mode: GrowthAutopilotMode;
  paused: boolean;
  pausedAt?: string | null;
  dailySendCap: number;
  dailyBudgetCents: number;
  explorationPercent: number;
  approvedSectorIds: string[];
  approvedSenderIds: string[];
  lastCycleAt?: string | null;
  /** Whether cold transport is configured and permitted for cold campaigns. */
  coldTransportReady: boolean;
}

export interface GrowthAutopilotDecisionDTO {
  id: string;
  sectorId?: string | null;
  sectorName?: string | null;
  cycleId: string;
  previousAllocation: number;
  newAllocation: number;
  reasoning: string;
  inputs: Record<string, unknown>;
  createdAt: string;
}

export type GrowthReplyIntent = (typeof GROWTH_REPLY_INTENTS)[number];

export type GrowthInboxView = (typeof GROWTH_INBOX_VIEWS)[number];

export interface GrowthInboxThreadDTO {
  id: string;
  prospectId: string;
  companyName?: string;
  contactDetailId?: string | null;
  campaignId?: string | null;
  senderIdentityId?: string | null;
  senderDisplayName?: string | null;
  senderEmail?: string | null;
  subject?: string | null;
  lastMessageAt: string;
  needsHumanReply: boolean;
  verificationRequestedAt?: string | null;
  lastIntent?: GrowthReplyIntent | null;
}

export interface GrowthInboxMessageDTO {
  id: string;
  threadId: string;
  direction: "INBOUND" | "OUTBOUND";
  fromEmail: string;
  toEmail: string;
  subject?: string | null;
  bodyText: string;
  intent?: GrowthReplyIntent | null;
  createdAt: string;
}

export interface GrowthReplyDraftDTO {
  id: string;
  threadId: string;
  language: string;
  draftText: string;
  contextSources: unknown[];
  knowledgeFactIds: string[];
  requiresHuman: boolean;
  humanRouteReason?: string | null;
  status: string;
  createdAt: string;
}

export type GrowthOpportunityStage = (typeof GROWTH_OPPORTUNITY_STAGES)[number];

export interface GrowthOpportunityDTO {
  id: string;
  prospectId: string;
  companyName?: string;
  stage: GrowthOpportunityStage;
  title: string;
  notes?: string | null;
  linkedCustomerId?: string | null;
  linkedJobId?: string | null;
  linkedEstimateId?: string | null;
  linkedServiceAgreementId?: string | null;
  lostReason?: string | null;
  wonAt?: string | null;
  createdAt: string;
  updatedAt: string;
}

export interface GrowthAnalyticsOverviewDTO {
  periodDays: number;
  sent: number;
  replied: number;
  meetings: number;
  opportunitiesOpen: number;
  won: number;
  suppressed: number;
  blocked: number;
  qualifiedRecipientIds: string[];
  coldTransportNote: string;
  coldTransportReady: boolean;
}

/** Growth intelligence overview for the dashboard. */
export interface GrowthIntelligenceOverviewDTO {
  pendingKnowledgeFacts: number;
  contradictions: number;
  suggestedCompetitors: number;
  autopilotMode: GrowthAutopilotMode;
  autopilotPaused: boolean;
  sectorsActive: number;
  threadsNeedingHuman: number;
  coldTransportReady: boolean;
}
