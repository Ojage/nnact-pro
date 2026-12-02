import type { GrowthCampaignPurpose, GrowthCampaignStatus, GrowthKnowledgeCategory, GrowthKnowledgeProvenance, GrowthKnowledgeSourceType, GrowthKnowledgeStatus, GrowthOutboundStatus, GrowthProspectLifecycle, GrowthSenderVerificationState, GrowthSuppressionReason } from "./growth.types.js";
export type { GrowthAnalyticsOverviewDTO, GrowthAutopilotDecisionDTO, GrowthAutopilotMode, GrowthAutopilotSettingsDTO, GrowthCampaignPurpose, GrowthCampaignStatus, GrowthCompetitorClassification, GrowthCompetitorDTO, GrowthCompetitorReviewStatus, GrowthContactDetailDTO, GrowthContactDetailKind, GrowthDuplicateField, GrowthDuplicateMatchDTO, GrowthInboxMessageDTO, GrowthInboxThreadDTO, GrowthInboxView, GrowthIngestStatus, GrowthIntelligenceOverviewDTO, GrowthKnowledgeCategory, GrowthKnowledgeFactDTO, GrowthKnowledgeIngestRunDTO, GrowthKnowledgeProvenance, GrowthKnowledgeSourceType, GrowthKnowledgeStatus, GrowthOpportunityDTO, GrowthOpportunityStage, GrowthOutboundStatus, GrowthProspectDTO, GrowthProspectLifecycle, GrowthProspectSource, GrowthRecipientStatus, GrowthReplyDraftDTO, GrowthReplyIntent, GrowthSectorDTO, GrowthSenderIdentityDTO, GrowthSenderVerificationState, GrowthSuppressionDTO, GrowthSuppressionReason, GrowthSuppressionScope } from "./growth.types.js";

// NNACT Pro — Growth & Outreach domain (Stage 1: prospects, senders, suppression).
//
// Single source of truth shared by the API, web and mobile so the prospect
// lifecycle, sender verification states and suppression vocabulary cannot drift
// between surfaces.
//
// The vocabulary is deliberately explicit about provenance: a contact detail
// carries the source and date it was captured, and a sender identity is a real
// verified inbox rather than a persona. Suppression is a first-class record,
// not a boolean flag, because an opt-out must survive export, merge and import.

export const GROWTH_PROSPECT_LIFECYCLE = [
  "NEW",
  "RESEARCHING",
  "VERIFIED",
  "CONTACTED",
  "ENGAGED",
  "MEETING_BOOKED",
  "QUOTED",
  "WON",
  "LOST",
  "DO_NOT_CONTACT",
] as const;

/** Lifecycle states that are still workable (not won, lost or blocked). */
export const GROWTH_OPEN_LIFECYCLES: readonly GrowthProspectLifecycle[] = [
  "NEW",
  "RESEARCHING",
  "VERIFIED",
  "CONTACTED",
  "ENGAGED",
  "MEETING_BOOKED",
  "QUOTED",
];

export const GROWTH_PROSPECT_SOURCE = [
  "WEBSITE",
  "REFERRAL",
  "EXISTING_CUSTOMER",
  "EVENTS",
  "DIRECTORY",
  "COLD_RESEARCH",
  "IMPORT",
  "OTHER",
] as const;

export const GROWTH_CONTACT_DETAIL_KIND = ["EMAIL", "PHONE", "WHATSAPP"] as const;

export const GROWTH_SENDER_VERIFICATION_STATE = [
  "PENDING",
  "VERIFIED",
  "FAILED",
  "REVOKED",
] as const;

export const GROWTH_SUPPRESSION_SCOPE = ["EMAIL", "DOMAIN", "PHONE", "COMPANY"] as const;

export const GROWTH_SUPPRESSION_REASON = [
  "OPT_OUT",
  "HARD_BOUNCE",
  "COMPLAINT",
  "MANUAL_BLOCK",
  "LEGAL_REQUEST",
  "PREVIOUS_CUSTOMER_DO_NOT_CONTACT",
  "OTHER",
] as const;

/** Human labels for the sender registry. */
export const GROWTH_SENDER_VERIFICATION_LABELS: Record<GrowthSenderVerificationState, string> = {
  PENDING: "Awaiting verification",
  VERIFIED: "Verified",
  FAILED: "Verification failed",
  REVOKED: "Revoked",
};

export const GROWTH_SUPPRESSION_REASON_LABELS: Record<GrowthSuppressionReason, string> = {
  OPT_OUT: "Opted out",
  HARD_BOUNCE: "Hard bounce",
  COMPLAINT: "Complaint",
  MANUAL_BLOCK: "Manually blocked",
  LEGAL_REQUEST: "Legal request",
  PREVIOUS_CUSTOMER_DO_NOT_CONTACT: "Existing customer — do not contact",
  OTHER: "Other",
};

/** Fields the duplicate check can match on. */
export const GROWTH_DUPLICATE_FIELDS = ["EMAIL", "DOMAIN", "PHONE", "COMPANY"] as const;

/** Campaign taxonomy. Mirrors growth_campaign_purpose in the database. */
export const GROWTH_CAMPAIGN_PURPOSE = [
  "COLD_OUTREACH",
  "PERMISSION_MARKETING",
  "EXISTING_CUSTOMER",
] as const;

export const GROWTH_CAMPAIGN_PURPOSE_LABELS: Record<GrowthCampaignPurpose, string> = {
  COLD_OUTREACH: "Cold outreach",
  PERMISSION_MARKETING: "Permission marketing",
  EXISTING_CUSTOMER: "Existing customer",
};

/** Mirrors growth_campaign_status in the database. */
export const GROWTH_CAMPAIGN_STATUS = [
  "DRAFT",
  "RESEARCHING",
  "READY_FOR_REVIEW",
  "IN_REVIEW",
  "APPROVED",
  "SCHEDULED",
  "RUNNING",
  "PAUSED",
  "COMPLETED",
  "CANCELLED",
] as const;

export const GROWTH_CAMPAIGN_STATUS_LABELS: Record<GrowthCampaignStatus, string> = {
  DRAFT: "Draft",
  RESEARCHING: "Researching",
  READY_FOR_REVIEW: "Ready for review",
  IN_REVIEW: "In review",
  APPROVED: "Approved",
  SCHEDULED: "Scheduled",
  RUNNING: "Running",
  PAUSED: "Paused",
  COMPLETED: "Completed",
  CANCELLED: "Cancelled",
};

/** Mirrors growth_campaign_recipient_status in the database. */
export const GROWTH_RECIPIENT_STATUS = [
  "PENDING",
  "QUEUED",
  "SENT",
  "REPLIED",
  "OPTED_OUT",
  "BOUNCED",
  "SUPPRESSED",
  "BLOCKED",
  "SKIPPED",
  "CONVERTED",
] as const;

/** Mirrors growth_outbound_status in the database. */
export const GROWTH_OUTBOUND_STATUS = [
  "QUEUED",
  "SENT",
  "FAILED",
  "SUPPRESSED",
  "BLOCKED",
] as const;

export const GROWTH_OUTBOUND_STATUS_LABELS: Record<GrowthOutboundStatus, string> = {
  QUEUED: "Queued",
  SENT: "Sent",
  FAILED: "Failed",
  SUPPRESSED: "Suppressed",
  BLOCKED: "Blocked",
};

// ────────────────────────────────────────────────────────────────────────────
// Stage 2 — Project Knowledge (company intelligence)
//
// A knowledge fact is only usable in outreach once a human has approved it, and
// it always carries the passage and location it came from. The vocabulary below
// keeps "where did this come from", "how sure are we" and "may we say it" as
// separate, explicit fields, because conflating them is how a private
// operational record silently becomes a public sales claim.
// ────────────────────────────────────────────────────────────────────────────

/** What kind of material a fact was extracted from. */
export const GROWTH_KNOWLEDGE_SOURCE_TYPE = [
  "WEBSITE",
  "INTERNAL_DOCUMENT",
  "MANUAL_ENTRY",
  "AI_INFERENCE",
] as const;

/**
 * Approval lifecycle. Only APPROVED facts may be used in campaign copy; PENDING
 * is what a human reviews, REJECTED/OBSOLETE are retained for audit but are
 * never quotable.
 */
export const GROWTH_KNOWLEDGE_STATUS = [
  "PENDING",
  "APPROVED",
  "REJECTED",
  "OBSOLETE",
] as const;

/** How a fact was established, independent of approval. */
export const GROWTH_KNOWLEDGE_PROVENANCE = [
  /** Quoted or directly stated in the source; safe to attribute. */
  "SOURCED",
  /** Reasonable reading of a source passage; a human must confirm wording. */
  "INFERRED",
  /** Typed by a person. Authoritative, but still attributable to them. */
  "MANUAL",
] as const;

/** What the fact is about, used to group review and to gate campaign claims. */
export const GROWTH_KNOWLEDGE_CATEGORY = [
  "COMPANY_IDENTITY",
  "CONTACT_DETAILS",
  "SERVICE_AREA",
  "SERVICES",
  "EQUIPMENT_TYPES",
  "INDUSTRIES_SERVED",
  "POSITIONING",
  "CREDENTIALS",
  "GUARANTEES",
  "CASE_STUDIES",
  "CUSTOMER_REFERENCES",
  "PRICING",
  "CALL_TO_ACTION",
  "SALES_MATERIALS",
] as const;

/** Human labels for the knowledge review queue. */
export const GROWTH_KNOWLEDGE_CATEGORY_LABELS: Record<GrowthKnowledgeCategory, string> = {
  COMPANY_IDENTITY: "Company identity",
  CONTACT_DETAILS: "Contact details",
  SERVICE_AREA: "Service area",
  SERVICES: "Services",
  EQUIPMENT_TYPES: "Equipment types",
  INDUSTRIES_SERVED: "Industries served",
  POSITIONING: "Positioning",
  CREDENTIALS: "Credentials",
  GUARANTEES: "Guarantees",
  CASE_STUDIES: "Case studies",
  CUSTOMER_REFERENCES: "Customer references",
  PRICING: "Pricing",
  CALL_TO_ACTION: "Call to action",
  SALES_MATERIALS: "Sales materials",
};

export const GROWTH_KNOWLEDGE_STATUS_LABELS: Record<GrowthKnowledgeStatus, string> = {
  PENDING: "Awaiting review",
  APPROVED: "Approved",
  REJECTED: "Rejected",
  OBSOLETE: "Obsolete",
};

export const GROWTH_KNOWLEDGE_PROVENANCE_LABELS: Record<GrowthKnowledgeProvenance, string> = {
  SOURCED: "Sourced",
  INFERRED: "Inferred",
  MANUAL: "Manual entry",
};

export const GROWTH_KNOWLEDGE_SOURCE_TYPE_LABELS: Record<GrowthKnowledgeSourceType, string> = {
  WEBSITE: "Website",
  INTERNAL_DOCUMENT: "Internal document",
  MANUAL_ENTRY: "Manual entry",
  AI_INFERENCE: "AI proposal",
};

/** Only these categories may be quoted in outreach copy. */
export const GROWTH_CAMPAIGN_SAFE_CATEGORIES: readonly GrowthKnowledgeCategory[] = [
  "COMPANY_IDENTITY",
  "CONTACT_DETAILS",
  "SERVICE_AREA",
  "SERVICES",
  "EQUIPMENT_TYPES",
  "INDUSTRIES_SERVED",
  "POSITIONING",
  "CREDENTIALS",
  "GUARANTEES",
  "CASE_STUDIES",
  "CUSTOMER_REFERENCES",
  "CALL_TO_ACTION",
];

/** Categories that are internal-only: quoting them externally is not a sales claim. */
export const GROWTH_INTERNAL_ONLY_CATEGORIES: readonly GrowthKnowledgeCategory[] = ["PRICING"];

/** Result of one ingestion pass over a source. */
export const GROWTH_INGEST_STATUS = [
  "COMPLETED",
  "PARTIAL",
  "FAILED",
  "BLOCKED",
] as const;

export const GROWTH_COMPETITOR_CLASSIFICATION = [
  "DIRECT_LOCAL",
  "REGIONAL",
  "INTERNATIONAL_REFERENCE",
  "UNRELATED",
] as const;

export const GROWTH_COMPETITOR_REVIEW_STATUS = [
  "SUGGESTED",
  "APPROVED",
  "REJECTED",
  "EXCLUDED",
] as const;

export const GROWTH_AUTOPILOT_MODES = ["OBSERVE", "ASSISTED", "AUTOPILOT"] as const;

export const GROWTH_REPLY_INTENTS = [
  "INTERESTED",
  "PRICING",
  "VERIFICATION",
  "SCHEDULING",
  "NOT_INTERESTED",
  "UNSUBSCRIBE",
  "COMPLAINT",
  "AUTO_REPLY",
  "OTHER",
] as const;

export const GROWTH_INBOX_VIEWS = [
  "all",
  "needs_reply",
  "all_replies",
  "sent",
  "interested",
  "meeting",
  "unsubscribe",
  "complaint",
  "failed",
] as const;

export const GROWTH_OPPORTUNITY_STAGES = [
  "LEAD",
  "QUALIFIED",
  "MEETING_SCHEDULED",
  "SITE_ASSESSMENT",
  "ESTIMATE_SENT",
  "NEGOTIATION",
  "WON",
  "LOST",
] as const;

