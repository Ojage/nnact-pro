import type { COMEBACK_ACTION_STATUS, COMEBACK_BILLING_DECISION, COMEBACK_COMMUNICATION_KIND, COMEBACK_CORRECTIVE_ACTION_KIND, COMEBACK_COST_CLASS, COMEBACK_COST_KIND, COMEBACK_CUSTOMER_CONFIRMATION, COMEBACK_EVIDENCE_KIND, COMEBACK_FAULT_RELATIONSHIP, COMEBACK_INTAKE_REASON, COMEBACK_MONITORING_OUTCOME, COMEBACK_PREVENTABILITY, COMEBACK_RESPONSIBILITY, COMEBACK_ROOT_CAUSE, COMEBACK_SEVERITY, COMEBACK_STATUS, COMEBACK_WARRANTY_STATUS } from "./comeback.js";

export type ComebackStatus = (typeof COMEBACK_STATUS)[number];

export type ComebackSeverity = (typeof COMEBACK_SEVERITY)[number];

export type ComebackFaultRelationship = (typeof COMEBACK_FAULT_RELATIONSHIP)[number];

export type ComebackIntakeReason = (typeof COMEBACK_INTAKE_REASON)[number];

export type ComebackRootCause = (typeof COMEBACK_ROOT_CAUSE)[number];

export type ComebackResponsibility = (typeof COMEBACK_RESPONSIBILITY)[number];

export type ComebackPreventability = (typeof COMEBACK_PREVENTABILITY)[number];

export type ComebackBillingDecision = (typeof COMEBACK_BILLING_DECISION)[number];

export type ComebackWarrantyStatus = (typeof COMEBACK_WARRANTY_STATUS)[number];

export type ComebackActionStatus = (typeof COMEBACK_ACTION_STATUS)[number];

export type ComebackCorrectiveActionKind = (typeof COMEBACK_CORRECTIVE_ACTION_KIND)[number];

export type ComebackCostKind = (typeof COMEBACK_COST_KIND)[number];

export type ComebackCostClass = (typeof COMEBACK_COST_CLASS)[number];

export type ComebackEvidenceKind = (typeof COMEBACK_EVIDENCE_KIND)[number];

export type ComebackCommunicationKind = (typeof COMEBACK_COMMUNICATION_KIND)[number];

export type ComebackMonitoringOutcome = (typeof COMEBACK_MONITORING_OUTCOME)[number];

export type ComebackCustomerConfirmation = (typeof COMEBACK_CUSTOMER_CONFIRMATION)[number];

// ────────────────────────────────────────────────────────────────────────────
// Policy settings (per-org, JSONB in `orgs.business_settings`).
// ────────────────────────────────────────────────────────────────────────────
export interface ComebackSettings {
  /** Master switch; office can disable comeback intake globally. */
  enabled: boolean;
  /** Allow a technician to self-report a comeback from an assigned job. */
  allowTechnicianSelfReport: boolean;
  /** Workmanship warranty window counted from the original job completion. */
  workmanshipWarrantyDays: number;
  /** Parts warranty window counted from completion (or equipment expiry). */
  partsWarrantyDays: number;
  /** Window after completion in which a return is treated as a comeback. */
  comebackWindowDays: number;
  /** Window for duplicate detection (same original job + complaint). */
  duplicateWindowDays: number;
  /** Repeat count at which a case auto-escalates to the owner. Default 2. */
  escalationAfterCount: number;
  /** Monitoring window after RESOLVED before a valid no-relapse closes. */
  monitoringDays: number;
  /** Require evidence of customer confirmation before auto-closing. */
  requireFinalVerification: boolean;
  /** Target first-attendance hours per severity (SLA, reporting only). */
  slaAttendanceHours: Record<ComebackSeverity, number>;
}

// ────────────────────────────────────────────────────────────────────────────
// Warranty evaluation (pure)
// ────────────────────────────────────────────────────────────────────────────
export interface ComebackWarrantyEvaluation {
  status: ComebackWarrantyStatus;
  workmanshipEndsAt: Date | null;
  partsEndsAt: Date | null;
}

// ────────────────────────────────────────────────────────────────────────────
// Duplicate detection + repeat counting (case-level pure logic)
// ────────────────────────────────────────────────────────────────────────────
export interface ComebackCandidate {
  id: string;
  caseNumber: string;
  originalJobId: string | null;
  complaintSummary: string;
  createdAt: Date | string;
}

// ────────────────────────────────────────────────────────────────────────────
// Cost mathematics (pure)
// ────────────────────────────────────────────────────────────────────────────
export interface ComebackCostLine {
  costClass: ComebackCostClass;
  amountCents: number;
}

export interface ComebackCostTotals {
  internalCostCents: number;
  billableCents: number;
  supplierRecoverableCents: number;
}

// ────────────────────────────────────────────────────────────────────────────
// Metrics (pure) — comeback rate definition
// ────────────────────────────────────────────────────────────────────────────
export interface ComebackRateResult {
  completedJobs: number;
  comebackCases: number;
  ratePct: number; // percentage, 0 when no completed jobs
}

// ────────────────────────────────────────────────────────────────────────────
// DTOs
// ────────────────────────────────────────────────────────────────────────────
export interface ComebackCaseListItemDTO {
  id: string;
  orgId: string;
  caseNumber: string;
  originalJobId: string | null;
  originalJobNumber: string | null;
  customerId: string | null;
  customerName: string | null;
  equipmentId: string | null;
  equipmentLabel: string | null;
  complaintSummary: string;
  status: ComebackStatus;
  severity: ComebackSeverity;
  faultRelationship: ComebackFaultRelationship;
  responsibility: ComebackResponsibility | null;
  billingDecision: ComebackBillingDecision;
  warrantyStatus: ComebackWarrantyStatus;
  repeatNumber: number;
  escalationLevel: number;
  reportedAt: Date;
  resolvedAt: Date | null;
  closedAt: Date | null;
  internalCostCents: number;
  assignedTechnicianId: string | null;
}

export interface ComebackWarrantyDTO {
  status: ComebackWarrantyStatus;
  workmanshipEndsAt: string | null;
  partsEndsAt: string | null;
}

export interface ComebackCaseDetailDTO extends ComebackCaseListItemDTO {
  intakeReason: ComebackIntakeReason;
  complaintDetails: string | null;
  originalComplaint: string | null;
  originalDiagnosis: string | null;
  originalRepairSummary: string | null;
  originalJobCompletedAt: string | null;
  rootCause: ComebackRootCause | null;
  rootCauseNotes: string | null;
  preventability: ComebackPreventability | null;
  preventabilityNote: string | null;
  customerConfirmation: ComebackCustomerConfirmation;
  monitoringOutcome: ComebackMonitoringOutcome;
  assignedReviewerId: string | null;
  warranty: ComebackWarrantyDTO;
  resolutionSummary: string | null;
  chargeAmountCents: number;
  costs: Array<{
    id: string;
    kind: ComebackCostKind;
    costClass: ComebackCostClass;
    description: string;
    amountCents: number;
    supplierName: string | null;
    recordedBy: string | null;
    createdAt: string;
  }>;
  correctiveActions: Array<{
    id: string;
    kind: ComebackCorrectiveActionKind;
    description: string;
    ownerId: string | null;
    status: ComebackActionStatus;
    dueAt: string | null;
    completedAt: string | null;
    createdAt: string;
  }>;
  evidence: Array<{
    id: string;
    kind: ComebackEvidenceKind;
    photoId: string | null;
    note: string | null;
    createdBy: string | null;
    createdAt: string;
  }>;
  communications: Array<{
    id: string;
    kind: ComebackCommunicationKind;
    summary: string;
    happenedAt: string;
    createdBy: string | null;
    createdAt: string;
  }>;
  followUps: Array<{
    id: string;
    scheduledAt: string;
    outcome: ComebackMonitoringOutcome;
    note: string | null;
    checkedBy: string | null;
    checkedAt: string | null;
    createdAt: string;
  }>;
  statusHistory: Array<{
    fromStatus: ComebackStatus | null;
    toStatus: ComebackStatus;
    reason: string | null;
    changedBy: string | null;
    createdAt: string;
  }>;
  considerationNotes: string | null;
  denyReason: string | null;
}

export interface ComebackAnalyticsDTO {
  periodDays: number;
  totalOpen: number;
  totalClosed: number;
  totalNotComeback: number;
  repeatedCount: number;
  escalatedCount: number;
  rate: ComebackRateResult;
  avgResolutionHours: number | null;
  totalInternalCostCents: number;
  totalBillableCents: number;
  totalSupplierRecoverableCents: number;
  byStatus: Record<string, number>;
  bySeverity: Record<ComebackSeverity, number>;
  byFaultRelationship: Record<string, number>;
  byResponsibility: Record<string, number>;
  byRootCause: Record<string, number>;
  topModels: Array<{ equipmentModelId: string | null; label: string; cases: number; repeatRatePct: number }>;
  trend: Array<{ week: string; created: number; resolved: number }>;
}

export interface ComebackTechnicianMetricDTO {
  userId: string;
  name: string;
  casesAssignedCount: number;
  casesResolvedOwnCount: number;
  reopenedInPeriodCount: number;
  avgResolutionHours: number | null;
  totalInternalCostCents: number;
  totalBillableCents: number;
}
