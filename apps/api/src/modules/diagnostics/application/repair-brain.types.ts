export interface CreateEquipmentModelInput {
  manufacturer: string;
  brand?: string;
  modelNumber: string;
  modelName?: string;
  variant?: string;
  category: string;
  subcategory?: string;
  productFamily?: string;
  manufactureYears?: { from?: number; to?: number };
  specifications?: Record<string, unknown>;
  aliases?: string[];
  notes?: string;
}

export interface ProposalDraftInput {
  jobId: string;
  equipmentId?: string;
  equipmentModelId?: string;
  session?: {
    id: string;
    customerComplaint?: string | null;
    summary?: string | null;
    errorCodes?: string[];
    knownFaultId?: string | null;
  } | null;
  outcomes: Array<{
    outcome: string;
    whatWasDone?: string | null;
    partsUsed?: Array<{ partName: string; oemPartNumber?: string; quantity?: number }>;
    conclusion?: string | null;
    isFailedAttempt?: boolean;
  }>;
  measurements: Array<{
    parameter: string;
    observedValue?: string | null;
    unit?: string | null;
    result: string;
    expectedMin?: string | null;
    expectedMax?: string | null;
  }>;
  knownFault?: { id: string; title: string; faultCode?: string | null } | null;
}
