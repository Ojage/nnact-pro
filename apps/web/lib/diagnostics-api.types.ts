export type DiagnosticSessionStatus =
  | "not_started"
  | "identification_required"
  | "workflow_ready"
  | "testing"
  | "blocked"
  | "inconclusive"
  | "diagnosed"
  | "escalated"
  | "under_review"
  | "completed";

export interface DiagnosticOverview {
  activeSessions: number;
  blockedSessions: number;
  unsupportedOrUnresolved: number;
  publishedWorkflows: number;
  pilotWorkflows: number;
  openCorrections: number;
  safetyCriticalCorrections: number;
}

export interface DiagnosticWorkflow {
  id: string;
  orgId: string;
  name: string;
  productType: string;
  make?: string | null;
  modelFamily?: string | null;
  versionNumber: number;
  supportStatus: "validated" | "pilot" | "experimental" | "unsupported";
  lifecycleStatus: string;
  sourceRevision?: string | null;
  applicability: { models?: string[]; excludedModels?: string[]; notes?: string[] };
  limitations: string[];
  updatedAt: string;
  createdAt: string;
}

export interface TraceRoute {
  id: string;
  stepId: string;
  label: string;
  routeKind: string;
  endpoint1?: string | null;
  endpoint2?: string | null;
  segmentIds: string[];
  continuityValid: boolean;
  disconnectedIslands: number;
  unintendedBranches: number;
  visualAuditStatus: string;
  validationNotes?: string | null;
}

export interface DiagnosticStep {
  id: string;
  workflowId: string;
  stepKey: string;
  publicLabel: string;
  sequence: number;
  mode: "field" | "guided" | "both";
  stepType: "check" | "decision" | "reference" | "stop";
  purpose?: string | null;
  safetyState?: string | null;
  powerState?: string | null;
  operatingCondition?: string | null;
  meterMode?: string | null;
  point1Label?: string | null;
  point1Endpoint?: string | null;
  point2Label?: string | null;
  point2Endpoint?: string | null;
  connector?: string | null;
  pin?: string | null;
  wireColor?: string | null;
  expectedText?: string | null;
  unit?: string | null;
  passInterpretation?: string | null;
  failInterpretation?: string | null;
  branchRules: Record<string, unknown>;
  sourceRefs: Array<Record<string, unknown>>;
  accessibilityNote?: string | null;
  validationStatus: string;
  routes: TraceRoute[];
}

export interface EquipmentSummary {
  id: string;
  type: string;
  make?: string | null;
  model?: string | null;
  serialNumber?: string | null;
}

export interface JobSummary {
  id: string;
  title: string;
  status: string;
  scheduledAt?: string | null;
}

export interface DiagnosticSession {
  id: string;
  jobId: string;
  equipmentId: string;
  workflowId?: string | null;
  workflowVersion?: number | null;
  status: DiagnosticSessionStatus;
  customerComplaint?: string | null;
  technicianObservation?: string | null;
  errorCodes: string[];
  serviceTests: Array<{ name: string; result?: string; note?: string }>;
  disposition?: string | null;
  summary?: string | null;
  version: number;
  startedAt: string;
  completedAt?: string | null;
  updatedAt: string;
}

export interface DiagnosticMeasurement {
  id: string;
  sessionId: string;
  stepId: string;
  valueText?: string | null;
  unit?: string | null;
  result: string;
  note?: string | null;
  unableReason?: string | null;
  recordedAt: string;
}

export interface DiagnosticSessionListItem {
  session: DiagnosticSession;
  equipment: EquipmentSummary;
  workflow: DiagnosticWorkflow | null;
}

export interface DiagnosticSessionDetail extends DiagnosticSessionListItem {
  job: JobSummary;
  measurements: DiagnosticMeasurement[];
  steps: DiagnosticStep[];
}

export interface CoverageFamily {
  productType: string;
  make: string;
  sessions: number;
  blocked: number;
  escalated: number;
  unsupported: number;
  bestWorkflow: {
    id: string;
    name: string;
    supportStatus: string;
    lifecycleStatus: string;
  } | null;
}

export interface CoverageCorrection {
  correction: {
    id: string;
    workflowId: string;
    workflowVersion: number;
    sessionId: string | null;
    stepId: string | null;
    category: string;
    severity: string;
    description: string;
    status: string;
    createdAt: string;
  };
  workflow: {
    id: string;
    name: string;
  };
}

export interface CoverageResponse {
  workflows: DiagnosticWorkflow[];
  families: CoverageFamily[];
  quality: {
    openCorrections: number;
    safetyCriticalCorrections: number;
    corrections: CoverageCorrection[];
  };
  demand: {
    totalSessions: number;
    unsupportedOrUnresolved: number;
    blocked: number;
    escalated: number;
  };
}

export interface DiagnosticOutput {
  sessionId: string;
  jobId: string;
  technician: {
    appliance: string;
    serialNumber?: string | null;
    complaint?: string | null;
    observation?: string | null;
    errorCodes: string[];
    workflow: {
      name: string;
      version: number;
      supportStatus: string;
      sourceRevision?: string | null;
    } | null;
    readings: Array<{
      check: string;
      points: string[];
      operatingCondition?: string | null;
      expected?: string | null;
      actual: string;
      result: string;
      note?: string | null;
      recordedAt: string;
    }>;
    disposition: string;
    summary: string;
    status: string;
  };
  customer: {
    appliance: string;
    concern: string;
    finding: string;
    recommendation: string;
    limitation?: string | null;
  };
}

export interface MetaOption {
  value: string;
  label: string;
}

export interface DiagnosticStepTemplate {
  key: string;
  name: string;
  description: string;
  stepType: "check" | "decision" | "reference" | "stop";
  mode: "field" | "guided" | "both";
  meterMode?: string;
  powerState?: string;
  operatingCondition?: string;
  point1Label?: string;
  point2Label?: string;
  connector?: string;
  pin?: string;
  unit?: string;
  expectedText?: string;
  passInterpretation?: string;
  failInterpretation?: string;
  accessibilityNote?: string;
}

export interface DiagnosticMeta {
  productTypes: MetaOption[];
  routeKinds: MetaOption[];
  meterModes: MetaOption[];
  powerStates: MetaOption[];
  operatingConditions: MetaOption[];
  units: MetaOption[];
  stepTemplates: DiagnosticStepTemplate[];
}

export interface ReadinessIssue {
  step: string;
  message: string;
}

export interface ReadinessReport {
  publishable: boolean;
  issues: ReadinessIssue[];
}
