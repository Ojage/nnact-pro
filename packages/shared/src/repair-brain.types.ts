import type { KNOWLEDGE_CONFIDENCE, KNOWLEDGE_PROPOSAL_STATUS, KNOWLEDGE_PROPOSAL_TYPE, KNOWLEDGE_SOURCE_TYPE, KNOWLEDGE_VERIFICATION_STATUS, MEASUREMENT_RESULT, PHOTO_CATEGORY, REPAIR_OUTCOME, SAFETY_WARNING, TECHNICAL_DOCUMENT_TYPE } from "./repair-brain.js";

export type KnowledgeConfidence = (typeof KNOWLEDGE_CONFIDENCE)[number];

export type KnowledgeVerificationStatus = (typeof KNOWLEDGE_VERIFICATION_STATUS)[number];

export type KnowledgeSourceType = (typeof KNOWLEDGE_SOURCE_TYPE)[number];

export type RepairOutcomeStatus = (typeof REPAIR_OUTCOME)[number];

export type SafetyWarning = (typeof SAFETY_WARNING)[number];

export type TechnicalDocumentType = (typeof TECHNICAL_DOCUMENT_TYPE)[number];

export type PhotoCategory = (typeof PHOTO_CATEGORY)[number];

export type MeasurementResult = (typeof MEASUREMENT_RESULT)[number];

export type KnowledgeProposalType = (typeof KNOWLEDGE_PROPOSAL_TYPE)[number];

export type KnowledgeProposalStatus = (typeof KNOWLEDGE_PROPOSAL_STATUS)[number];

export interface EquipmentModelDTO {
  id: string;
  orgId: string;
  manufacturer: string;
  brand?: string | null;
  modelNumber: string;
  modelName?: string | null;
  variant?: string | null;
  category: string;
  subcategory?: string | null;
  productFamily?: string | null;
  manufactureYears?: { from?: number; to?: number } | null;
  specifications: Record<string, unknown>;
  aliases: string[];
  normalizedIdentifier: string;
  notes?: string | null;
  createdBy?: string | null;
  createdAt: string;
  updatedAt: string;
}

export interface SymptomDTO {
  id: string;
  orgId: string;
  label: string;
  normalizedLabel: string;
  description?: string | null;
  category?: string | null;
  createdBy?: string | null;
  createdAt: string;
}

export interface KnownFaultDTO {
  id: string;
  orgId: string;
  equipmentModelId: string;
  faultCode?: string | null;
  normalizedFaultCode?: string | null;
  title: string;
  description?: string | null;
  severity?: string | null;
  frequency?: string | null;
  safetyWarnings: SafetyWarning[];
  probableCauses: string[];
  confidenceStatus: KnowledgeConfidence;
  verificationStatus: KnowledgeVerificationStatus;
  sourceType?: KnowledgeSourceType | null;
  sourceJobId?: string | null;
  sourceEquipmentId?: string | null;
  createdBy?: string | null;
  verifiedBy?: string | null;
  verifiedAt?: string | null;
  revision: number;
  createdAt: string;
  updatedAt: string;
  symptoms?: SymptomDTO[];
}

export interface RepairProcedureDTO {
  id: string;
  orgId: string;
  equipmentModelId: string;
  knownFaultId?: string | null;
  title: string;
  description?: string | null;
  prerequisites: string[];
  safetyWarnings: SafetyWarning[];
  requiredTools: string[];
  requiredParts: Array<{ partName: string; oemPartNumber?: string }>;
  steps: Array<{
    sequence: number;
    instruction: string;
    warning?: string;
    tool?: string;
    verification?: string;
  }>;
  expectedDurationMinutes?: number | null;
  skillLevel?: string | null;
  verificationSteps: string[];
  confidenceStatus: KnowledgeConfidence;
  verificationStatus: KnowledgeVerificationStatus;
  createdBy?: string | null;
  verifiedBy?: string | null;
  verifiedAt?: string | null;
  createdAt: string;
  updatedAt: string;
}

export interface FieldMeasurementDTO {
  id: string;
  orgId: string;
  sessionId?: string | null;
  repairOutcomeId?: string | null;
  equipmentModelId?: string | null;
  testPointId?: string | null;
  parameter: string;
  unit?: string | null;
  expectedMin?: string | null;
  expectedMax?: string | null;
  expectedExact?: string | null;
  observedValue?: string | null;
  result: MeasurementResult;
  testLocation?: string | null;
  instrumentUsed?: string | null;
  notes?: string | null;
  recordedBy?: string | null;
  recordedAt: string;
}

export interface ModelPartDTO {
  id: string;
  orgId: string;
  equipmentModelId: string;
  catalogItemId?: string | null;
  partName: string;
  oemPartNumber?: string | null;
  manufacturer?: string | null;
  alternativePartNumber?: string | null;
  specifications: Record<string, unknown>;
  reliabilityNotes?: string | null;
  lastKnownPriceCents?: number | null;
  confidenceStatus: KnowledgeConfidence;
  verificationStatus: KnowledgeVerificationStatus;
  compatibleModelIds: string[];
  createdBy?: string | null;
  verifiedBy?: string | null;
  verifiedAt?: string | null;
  createdAt: string;
  updatedAt: string;
}

export interface RepairOutcomeDTO {
  id: string;
  orgId: string;
  jobId: string;
  equipmentId: string;
  equipmentModelId?: string | null;
  diagnosticSessionId?: string | null;
  knownFaultId?: string | null;
  repairProcedureId?: string | null;
  outcome: RepairOutcomeStatus;
  whatWasDone?: string | null;
  partsUsed: Array<{ partName: string; oemPartNumber?: string; quantity?: number }>;
  laborMinutes?: number | null;
  technicianId?: string | null;
  machineStatus?: string | null;
  technicianConfidence?: number | null;
  customerOutcome?: string | null;
  followUpNeeded: boolean;
  isFailedAttempt: boolean;
  conclusion?: string | null;
  notes?: string | null;
  createdAt: string;
}

export interface KnowledgeProposalDTO {
  id: string;
  orgId: string;
  sourceJobId?: string | null;
  sourceEquipmentId?: string | null;
  sourceSessionId?: string | null;
  sourceRepairOutcomeId?: string | null;
  equipmentModelId?: string | null;
  proposalType: KnowledgeProposalType;
  title: string;
  payload: Record<string, unknown>;
  status: KnowledgeProposalStatus;
  proposedBy?: string | null;
  reviewedBy?: string | null;
  verifiedBy?: string | null;
  targetEntityType?: string | null;
  targetEntityId?: string | null;
  reviewNotes?: string | null;
  createdAt: string;
  updatedAt: string;
}

export interface RepairBrainSearchResults {
  models: Array<{ id: string; manufacturer: string; modelNumber: string; modelName?: string | null; category: string }>;
  faults: Array<{ id: string; equipmentModelId: string; title: string; faultCode?: string | null }>;
  parts: Array<{ id: string; equipmentModelId: string; partName: string; oemPartNumber?: string | null }>;
  procedures: Array<{ id: string; equipmentModelId: string; title: string; type: "repair" | "diagnostic" }>;
  documents: Array<{ id: string; title: string; documentType: string; equipmentModelId?: string | null }>;
  repairHistory: Array<{ id: string; equipmentModelId?: string | null; outcome: string; conclusion?: string | null }>;
}

/**
 * Configuration-driven knowledge template for an equipment category.
 * Washers, refrigerators and air conditioners each define their own set of
 * navigation sections without any code changes to the generic engine.
 */
export interface KnowledgeTemplateSection {
  /** Stable section key, e.g. "drainage" or "refrigeration-circuit". */
  key: string;
  label: string;
  /** Grouping bucket for navigation, e.g. "Machine", "Diagnostics", "Field Intelligence". */
  group?: string;
  /** Content kind: "content" | "system" | "components" | "error-codes" | "sequences" | "service-mode" | "articles" | "repair-cases". */
  kind: string;
  ordinal: number;
}

export interface EquipmentCategoryTemplate {
  sections: KnowledgeTemplateSection[];
}

export interface EquipmentCategoryDTO {
  id: string;
  orgId: string;
  name: string;
  slug: string;
  subcategory?: string | null;
  productFamily?: string | null;
  description?: string | null;
  template: EquipmentCategoryTemplate;
  createdAt: string;
  updatedAt: string;
}

export interface ManufacturerDTO {
  id: string;
  orgId: string;
  name: string;
  slug: string;
  country?: string | null;
  notes?: string | null;
  createdAt: string;
  updatedAt: string;
}

export interface EquipmentSystemDTO {
  id: string;
  orgId: string;
  categoryId: string;
  name: string;
  slug: string;
  reference?: string | null;
  description?: string | null;
  ordinal: number;
}

export interface EquipmentSubsystemDTO {
  id: string;
  orgId: string;
  systemId: string;
  name: string;
  slug: string;
  reference?: string | null;
  description?: string | null;
  ordinal: number;
}

export type ComponentKind =
  | "generic"
  | "actuator"
  | "sensor"
  | "pcb"
  | "connector"
  | "wiring"
  | "harness"
  | "valve"
  | "motor"
  | "compressor"
  | "pump"
  | "heater"
  | "fan"
  | "belt"
  | "seal"
  | "filter";

export interface EquipmentComponentDTO {
  id: string;
  orgId: string;
  subsystemId: string;
  name: string;
  slug: string;
  kind: ComponentKind;
  reference?: string | null;
  manufacturerPartNumber?: string | null;
  description?: string | null;
  ordinal: number;
}

export interface EquipmentConnectorDTO {
  id: string;
  orgId: string;
  componentId: string;
  board?: string | null;
  label: string;
  description?: string | null;
  ordinal: number;
}

export interface EquipmentTerminalDTO {
  id: string;
  orgId: string;
  connectorId: string;
  pin: number;
  signal?: string | null;
  wireColor?: string | null;
  description?: string | null;
  ordinal?: number | null;
}

export interface MeasurementPointDTO {
  id: string;
  orgId: string;
  componentId?: string | null;
  connectorId?: string | null;
  name: string;
  parameter: string;
  unit?: string | null;
  expectedMin?: number | null;
  expectedMax?: number | null;
  expectedExact?: number | null;
  measurementConditions?: string | null;
  instrumentRequired?: string | null;
  safetyNotes?: string | null;
  reference?: string | null;
}

export interface KnowledgeTemplateSectionDTO {
  id: string;
  orgId: string;
  categoryId: string;
  sectionKey: string;
  label: string;
  group?: string | null;
  kind: string;
  ordinal: number;
}

export interface EquipmentErrorCodeDTO {
  id: string;
  orgId: string;
  equipmentModelId: string;
  systemId?: string | null;
  code: string;
  normalizedCode: string;
  meaning?: string | null;
  description?: string | null;
  preconditions: string[];
  likelyCauses: string[];
  correctiveActions: string[];
  severity?: string | null;
  confidenceStatus: KnowledgeConfidence;
  verificationStatus: KnowledgeVerificationStatus;
  revision: number;
  createdAt: string;
  updatedAt: string;
}

export interface OperatingSequenceDTO {
  id: string;
  orgId: string;
  equipmentModelId: string;
  systemId?: string | null;
  name: string;
  phase?: string | null;
  description?: string | null;
  steps: Array<{ sequence: number; label: string; detail?: string; duration?: string }>;
  ordinal: number;
}

export interface ServiceModeDTO {
  id: string;
  orgId: string;
  equipmentModelId: string;
  name: string;
  entryProcedure?: string | null;
  parameters: Array<{ code: string; label: string; description?: string }>;
  description?: string | null;
  safetyWarnings: SafetyWarning[];
}

export interface KnowledgeArticleDTO {
  id: string;
  orgId: string;
  equipmentModelId?: string | null;
  categoryId?: string | null;
  title: string;
  slug: string;
  kind: string;
  body: string;
  summary?: string | null;
  tags: string[];
  verificationStatus: KnowledgeVerificationStatus;
  revision: number;
  createdAt: string;
  updatedAt: string;
}

export interface KnowledgeEdgeDTO {
  id: string;
  orgId: string;
  sourceType: string;
  sourceId: string;
  relationship: string;
  targetType: string;
  targetId: string;
  meta: Record<string, unknown>;
  createdAt: string;
}

/**
 * A decoded taxonomy tree for a model/workspace: category template joined
 * with the normalized systems/subsystems/components/connectors topology.
 */
export interface EquipmentTaxonomyDTO {
  category?: EquipmentCategoryDTO | null;
  template: KnowledgeTemplateSection[];
  systems: Array<
    EquipmentSystemDTO & {
      subsystems: Array<EquipmentSubsystemDTO & { components: EquipmentComponentDTO[] }>;
    }
  >;
}
