export interface EquipmentModel {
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
  specifications: Record<string, unknown>;
  aliases: string[];
  normalizedIdentifier: string;
  notes?: string | null;
  createdAt: string;
  updatedAt: string;
}

export interface KnownFault {
  id: string;
  equipmentModelId: string;
  faultCode?: string | null;
  title: string;
  description?: string | null;
  severity?: string | null;
  frequency?: string | null;
  probableCauses: string[];
  confidenceStatus: string;
  verificationStatus: string;
  tags?: string[];
  usefulCount?: number;
  lastUsedAt?: string | null;
  symptoms?: Array<{ id: string; label: string }>;
}

export interface RepairProcedure {
  id: string;
  equipmentModelId: string;
  knownFaultId?: string | null;
  title: string;
  description?: string | null;
  prerequisites?: string[];
  safetyWarnings?: Array<{ type?: string; message?: string }>;
  requiredTools?: string[];
  requiredParts?: Array<{ partName: string; oemPartNumber?: string }>;
  steps?: Array<{ sequence: number; instruction: string; warning?: string; tool?: string; verification?: string }>;
  expectedDurationMinutes?: number | null;
  skillLevel?: string | null;
  verificationSteps?: string[];
  tags?: string[];
  usefulCount?: number;
  lastUsedAt?: string | null;
}

export interface ModelPart {
  id: string;
  equipmentModelId: string;
  partName: string;
  oemPartNumber?: string | null;
  manufacturer?: string | null;
  alternativePartNumber?: string | null;
  reliabilityNotes?: string | null;
  lastKnownPriceCents?: number | null;
  tags?: string[];
  usefulCount?: number;
}

export interface TestPoint {
  id: string;
  equipmentModelId: string;
  component?: string | null;
  board?: string | null;
  connector?: string | null;
  pin?: string | null;
  description?: string | null;
  expectedMin?: string | null;
  expectedMax?: string | null;
  expectedExact?: string | null;
  unit?: string | null;
  warning?: string | null;
}

export interface ModelProfile {
  model: EquipmentModel;
  faults: KnownFault[];
  repairProcedures: RepairProcedure[];
  parts: ModelPart[];
  testPoints: TestPoint[];
  documents: Array<{ id: string; title: string; documentType: string }>;
  explodedViews: Array<{ id: string; title: string }>;
  diagnosticWorkflows: Array<{ id: string; name: string }>;
  repairStats: {
    totalRepairs: number;
    successfulRepairs: number;
    averageLaborMinutes: number;
    lastRepairAt?: string | null;
    byFault: Record<string, { count: number; topSolutions: Array<{ action: string; count: number }> }>;
    partUsage?: Record<string, { oemPartNumber?: string | null; count: number }>;
  };
  instanceCount: number;
}

export interface RepairBrainSearchResults {
  models: Array<{ id: string; manufacturer: string; modelNumber: string; modelName?: string | null; category: string }>;
  faults: Array<{ id: string; equipmentModelId: string; title: string; faultCode?: string | null; snippet?: string }>;
  parts: Array<{ id: string; equipmentModelId: string; partName: string; oemPartNumber?: string | null }>;
  procedures: Array<{ id: string; equipmentModelId?: string | null; title: string; type: string; snippet?: string }>;
  documents: Array<{ id: string; title: string; documentType: string; equipmentModelId?: string | null; snippet?: string }>;
  repairHistory: Array<{ id: string; outcome: string; conclusion?: string | null; equipmentModelId?: string | null; snippet?: string }>;
}

export interface TrendingKnowledge {
  hotQueries: Array<{ query: string; count: number }>;
  helpfulFaults: Array<{ id: string; score: number; title: string; equipmentModelId?: string | null }>;
  helpfulProcedures: Array<{ id: string; score: number; title: string; equipmentModelId?: string | null }>;
  helpfulParts: Array<{ id: string; score: number; title: string; equipmentModelId?: string | null }>;
}

export interface SemanticSearchResult {
  available: boolean;
  hits: Array<{
    kind: "fault" | "procedure" | "part";
    id: string;
    equipmentModelId: string | null;
    title: string;
    snippet: string;
    score: number;
  }>;
}

export interface EquipmentTimeline {
  instance: Record<string, unknown>;
  model: EquipmentModel | null;
  diagnosticSessions: Array<Record<string, unknown>>;
  repairOutcomes: Array<Record<string, unknown>>;
  recentMeasurements: Array<Record<string, unknown>>;
}

export interface ModelInsights {
  healthScore: number;
  insightCounts: {
    faults: number;
    procedures: number;
    parts: number;
    testPoints: number;
    documents: number;
    repairs: number;
  };
  successRate: number;
  lastRepairAt: string | null;
  recurringFaults: Array<{ knownFaultId: string; title: string; count: number }>;
  partReliability: Array<{ name: string; oem?: string | null; timesProcured: number; note?: string | null }>;
  topPartsUsed: Array<{ name: string; count: number; oemPartNumber?: string | null }>;
  coverage: { faultsWithProcedure: number; faults: number; testPoints: number };
  recency: Array<{ id: string; title: string; kind: string; lastUsedAt: string | null }>;
}

export interface OrgRepairBrainHealth {
  healthScore: number;
  counts: {
    models: number;
    faults: number;
    procedures: number;
    parts: number;
    testPoints: number;
    documents: number;
    repairs: number;
    totalKnowledge: number;
  };
  verifiedFaults: number;
  faultsWithCoverage: number;
  successRate: number;
  topFaultCodes: Array<{ knownFaultId: string; title: string; count: number }>;
  modelsByKnowledge: Array<{
    id: string;
    manufacturer: string;
    modelNumber: string;
    faults: number;
    hasCoverage: boolean;
  }>;
}

export interface SuggestedFault {
  faultId: string;
  title: string;
  faultCode?: string | null;
  score: number;
  matchedSymptoms: string[];
}

export interface ProposalDraft {
  proposalType: string;
  title: string;
  payload: Record<string, unknown>;
  sourceJobId: string;
  sourceEquipmentId?: string;
  sourceSessionId?: string;
  sourceRepairOutcomeId?: string;
  equipmentModelId?: string;
}

export interface JobRepairBrainContext {
  job: { id: string; title: string; status: string; description?: string | null };
  equipment: Record<string, unknown> | null;
  equipmentModel: EquipmentModel | null;
  knownFaults: KnownFault[];
  availableSymptoms: Array<{ id: string; label: string; normalizedLabel: string }>;
  modelParts: Array<{ id: string; partName: string; oemPartNumber?: string | null; catalogItemId?: string | null }>;
  catalogItems: Array<{ id: string; name: string; priceCents: number }>;
  diagnosticSessions: Array<Record<string, unknown> & { workflow?: { id: string; name: string } | null }>;
  repairOutcomes: Array<Record<string, unknown>>;
  fieldMeasurements: Array<Record<string, unknown>>;
  repairStats: ModelProfile["repairStats"] | null;
  knowledgeProposals: Array<Record<string, unknown>>;
}
