export type { ActivityDTO, AgreementPaymentStatus, AgreementSnapshotDTO, AgreementStatus, ArAgingBucket, ArAgingBucketLabel, ArAgingReport, BenefitConfigDTO, BenefitOption, BillingFrequency, CapacityLimitDTO, ConsumablesPolicy, CreateTeamMemberResponseDTO, CustomerDTO, EmergencyCalloutCoverage, EquipmentStatus, EstimateConversionReport, InvoiceStatus, JobDTO, JobSource, JobStatus, MaintenanceFrequency, Money, PartsPolicy, PlanType, PortalLinkScope, PricingModel, RecurringJobDTO, RenewalType, ReportKind, ReportSummaryDTO, RevenueTrendPoint, RevenueTrendReport, SchedulePriority, ServiceAgreementAssetDTO, ServiceAgreementDTO, ServiceCategoryDTO, ServiceChecklistDTO, ServiceLocationDTO, ServicePlanDTO, ServicePlanStatusType, ServiceVisitDTO, ServiceVisitStatus, StaffRole, SyncConflictDTO, SyncErrorDTO, SyncErrorKind, SyncOpDTO, SyncOpTable, SyncOpType, SyncRequestDTO, SyncResolvedScopeDTO, SyncResponseDTO, SyncResultDTO, SyncScopeDTO, TargetCustomerType, TechnicianScorecard, TechnicianScorecardsReport, UserDTO, UserRoleName, VisitPartUsedDTO, VisitType } from "./index.types.js";

export * from "./auth.js";
export {
  AGENT_ID,
  AGENT_IDS,
  AGENT_AUTONOMY_TIERS,
  AGENT_REGISTRY,
  getAgentDefinition,
  resolveAgentId,
  isAgentId,
  scopeBelongsToAgent,
  type AgentId,
  type AgentAutonomyTier,
  type AgentDefinition,
  AGENT_STAGES,
  type AgentStage,
} from "./agent-registry.js";
export * from "./agent-office.js";
export * from "./team-credentials.js";
export * from "./portal.js";
export * from "./customer-portal.js";
export * from "./brand.js";
export * from "./sponsors.js";
export * from "./documents.js";
export * from "./estimate-checks.js";
export * from "./business-settings.js";
export * from "./operations.js";
export * from "./message-templates.js";
export * from "./sms-templates.js";
export * from "./notifications.js";
export * from "./currency.js";
export * from "./repair-brain.js";
export * from "./finance.js";
export * from "./comeback.js";
export * from "./growth.js";
export * from "./mobile-search.js";
export * from "./walkthroughs.js";
export * from "./content.js";
export * from "./content-document.js";
export * from "./publishing.js";
export * from "./ai.js";
export * from "./phone.js";
export * from "./api-error.js";
export * from "./resilience.js";
export * from "./agent.js";
export * from "./price-book.js";
export * from "./dispatch.js";
export * from "./triage.js";
export * from "./copilot.js";
export * from "./sourcing.js";
export * from "./payments.js";
export * from "./sync.js";
export * from "./sync-engine.js";
export * from "./memory-sync-store.js";
export * from "./sql-sync-store.js";
export * from "./onboarding.js";
export * from "./branch-management.js";
export * from "./spreadsheet-import.js";

// Shared domain enums + DTO types used by api, web, and mobile.

export const JOB_STATUS = [
  "draft",
  "lead",
  "scheduled",
  "in_progress",
  "completed",
  "canceled",
] as const;

/** Roles that can log into the staff product. The agent is a service identity, not a team member. */
export const STAFF_ROLES = ["owner", "dispatcher", "secretary", "technician"] as const;

export const AGENT_ROLE = "agent" as const;
export const USER_ROLES = [...STAFF_ROLES, AGENT_ROLE] as const;

export const JOB_SOURCE = ["staff", "customer_request", "agent"] as const;

export const INVOICE_STATUS = ["draft", "sent", "paid", "void"] as const;

// ──────────────────────────────────────────────────────────────────────────────
// Service Agreement & Preventive Maintenance domain (plans → agreements → visits)
// ──────────────────────────────────────────────────────────────────────────────

export const SERVICE_PLAN_STATUS = ["draft", "active", "inactive", "archived"] as const;

export const PLAN_TYPES = ["standard", "custom"] as const;

export const TARGET_CUSTOMER_TYPES = [
  "residential",
  "landlord",
  "small_business",
  "commercial",
  "industrial",
  "institutional",
] as const;

export const PRICING_MODELS = ["fixed", "per_asset", "per_visit", "custom_quote", "negotiated"] as const;

export const BILLING_FREQUENCIES = ["one_time", "monthly", "quarterly", "semi_annual", "annual"] as const;

export const MAINTENANCE_FREQUENCIES = [
  "monthly",
  "bi_monthly",
  "quarterly",
  "every_4_months",
  "semi_annual",
  "annual",
  "custom",
] as const;

export const RENEWAL_TYPES = ["manual", "automatic"] as const;

export const SCHEDULE_PRIORITIES = ["standard", "priority", "high_priority", "critical"] as const;

export const VISIT_TYPES = [
  "preventive",
  "inspection",
  "cleaning",
  "performance_testing",
  "safety_inspection",
  "full_service",
] as const;

export const EQUIPMENT_STATUSES = [
  "operational",
  "requires_attention",
  "under_repair",
  "offline",
  "retired",
] as const;

export const AGREEMENT_STATUS = [
  "draft",
  "pending_approval",
  "active",
  "suspended",
  "expired",
  "canceled",
  "renewed",
] as const;

export const AGREEMENT_PAYMENT_STATUS = ["unpaid", "partial", "paid"] as const;

export const SERVICE_VISIT_STATUS = [
  "scheduled",
  "confirmed",
  "in_progress",
  "completed",
  "rescheduled",
  "canceled",
  "missed",
] as const;

export const PARTS_POLICIES = [
  "not_included",
  "customer_pays",
  "labour_only",
  "discounted_parts",
  "parts_allowance",
  "custom",
] as const;

export const CONSUMABLES_POLICIES = ["included", "not_included", "limited"] as const;

export const EMERGENCY_CALLOUT_COVERAGES = [
  "priority_diagnosis_only",
  "labour_included",
  "labour_discounted",
  "custom",
] as const;

export const PORTAL_LINK_SCOPES = ["balance", "checkout", "receipts", "service_plans", "estimates", "service_history"] as const;

// cents, integer

// ──────────────────────────────────────────────────────────────────────────────
// Phase 5a — offline mobile sync. PR 1 wireformat shared by server + mobile.
// Ponytail: flat payload keeps DTO light; per-table validation happens in the
// executor (apps/api/src/sync/executor.ts) using Zod. Adding a new table = add
// a row to TABLES there. No TypeScript union gymnastics here.  Ceiling: if a
// table's row shape grows past ~30 fields, swap to typed DTOs per table.
// ──────────────────────────────────────────────────────────────────────────────

/** Tables that participate in offline sync. Source-of-truth = packages/db/src/schema.ts. */
export const SYNC_TABLES = [
  "jobs",
  "line_items",
  "invoices",
  "appointments",
  "customers",
  "estimates",
  "payments",
] as const;

export * from "./recurrence.js";
