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

export type MeasurementResult =
  | "pass"
  | "fail"
  | "within_range"
  | "out_of_range"
  | "unable"
  | "not_reproduced";

export interface DiagnosticWorkflow {
  id: string;
  name: string;
  productType: string;
  make?: string | null;
  modelFamily?: string | null;
  versionNumber: number;
  supportStatus: string;
}

export interface DiagnosticStep {
  id: string;
  workflowId: string;
  publicLabel: string;
  sequence: number;
  mode: "field" | "guided" | "both";
  stepType: string;
  purpose?: string | null;
  safetyState?: string | null;
  expectedText?: string | null;
  unit?: string | null;
  passInterpretation?: string | null;
  failInterpretation?: string | null;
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
  disposition?: string | null;
  summary?: string | null;
  version: number;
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
  recordedAt: string;
}

export interface EquipmentRow {
  id: string;
  type: string;
  make?: string | null;
  model?: string | null;
  serialNumber?: string | null;
  customerId: string;
}

export interface JobPhoto {
  id: string;
  jobId: string;
  filename: string;
  createdAt: string;
}

export interface DiagnosticSessionDetail {
  session: DiagnosticSession;
  equipment: EquipmentRow;
  workflow: DiagnosticWorkflow | null;
  job: { id: string; title: string; status: string; scheduledAt?: string | null };
  measurements: DiagnosticMeasurement[];
  steps: DiagnosticStep[];
}

// ── Repair Brain ──
export interface RepairBrainModel {
  id: string;
  manufacturer: string;
  brand?: string | null;
  modelNumber: string;
  modelName?: string | null;
  category: string;
  subcategory?: string | null;
  specifications: Record<string, unknown>;
  updatedAt: string;
}

export interface RepairBrainFault {
  id: string;
  equipmentModelId: string;
  faultCode?: string | null;
  title: string;
  description?: string | null;
  severity?: string | null;
  probableCauses: string[];
  confidenceStatus: string;
  verificationStatus: string;
  symptoms?: Array<{ id: string; label: string }>;
}

export interface RepairBrainModelProfile {
  model: RepairBrainModel;
  faults: RepairBrainFault[];
  repairProcedures: Array<{ id: string; title: string; description?: string | null; requiredTools?: string[]; steps?: Array<{ sequence: number; instruction: string; warning?: string }> }>;
  parts: Array<{ id: string; partName: string; oemPartNumber?: string | null; lastKnownPriceCents?: number | null }>;
  testPoints: Array<{ id: string; component?: string | null; description?: string | null; connector?: string | null; pin?: string | null; expectedMin?: string | null; expectedMax?: string | null; unit?: string | null }>;
  documents: Array<{ id: string; title: string; documentType: string }>;
  diagnosticWorkflows: Array<{ id: string; name: string }>;
  repairStats: {
    totalRepairs: number;
    successfulRepairs: number;
    averageLaborMinutes: number;
    byFault: Record<string, { count: number; topSolutions: Array<{ action: string; count: number }> }>;
  };
  instanceCount: number;
}

export interface RepairBrainSearchResults {
  models: Array<{ id: string; manufacturer: string; modelNumber: string; modelName?: string | null; category: string }>;
  faults: Array<{ id: string; equipmentModelId: string; title: string; faultCode?: string | null }>;
  parts: Array<{ id: string; equipmentModelId: string; partName: string; oemPartNumber?: string | null }>;
  procedures: Array<{ id: string; equipmentModelId: string; title: string; type: string }>;
  documents: Array<{ id: string; title: string; documentType: string; equipmentModelId?: string | null }>;
  repairHistory: Array<{ id: string; outcome: string; conclusion?: string | null; equipmentModelId?: string | null }>;
}
