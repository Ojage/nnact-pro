export type { ComponentKind, EquipmentCategoryDTO, EquipmentCategoryTemplate, EquipmentComponentDTO, EquipmentConnectorDTO, EquipmentErrorCodeDTO, EquipmentModelDTO, EquipmentSubsystemDTO, EquipmentSystemDTO, EquipmentTaxonomyDTO, EquipmentTerminalDTO, FieldMeasurementDTO, KnowledgeArticleDTO, KnowledgeConfidence, KnowledgeEdgeDTO, KnowledgeProposalDTO, KnowledgeProposalStatus, KnowledgeProposalType, KnowledgeSourceType, KnowledgeTemplateSection, KnowledgeTemplateSectionDTO, KnowledgeVerificationStatus, KnownFaultDTO, ManufacturerDTO, MeasurementPointDTO, MeasurementResult, ModelPartDTO, OperatingSequenceDTO, PhotoCategory, RepairBrainSearchResults, RepairOutcomeDTO, RepairOutcomeStatus, RepairProcedureDTO, SafetyWarning, ServiceModeDTO, SymptomDTO, TechnicalDocumentType } from "./repair-brain.types.js";

// NNACT Institutional Repair Brain — shared types and enums.

export const KNOWLEDGE_CONFIDENCE = [
  "unverified",
  "field_observation",
  "repeated_success",
  "technician_verified",
  "senior_verified",
  "manufacturer_confirmed",
] as const;

export const KNOWLEDGE_VERIFICATION_STATUS = [
  "field_note",
  "proposed",
  "reviewed",
  "verified",
  "rejected",
  "archived",
] as const;

export const KNOWLEDGE_SOURCE_TYPE = [
  "field_job",
  "manufacturer",
  "supplier",
  "internal_research",
  "field_observation",
  "verified_internal",
] as const;

export const REPAIR_OUTCOME = [
  "successful",
  "partial",
  "failed",
  "temporary_fix",
  "waiting_for_part",
  "customer_declined",
  "replacement_recommended",
  "unrepairable",
] as const;

export const SAFETY_WARNING = [
  "electrical_hazard",
  "high_voltage",
  "pressurized_refrigerant",
  "rotating_component",
  "hot_surface",
  "battery_hazard",
] as const;

export const TECHNICAL_DOCUMENT_TYPE = [
  "service_manual",
  "user_manual",
  "wiring_diagram",
  "schematic",
  "datasheet",
  "board_image",
  "exploded_view",
  "internal_report",
  "field_note",
  "video",
  "audio",
  "supplier_document",
] as const;

export const PHOTO_CATEGORY = [
  "nameplate",
  "before_repair",
  "after_repair",
  "component",
  "board",
  "wiring",
  "damage",
  "measurement",
  "part",
  "other",
] as const;

export const MEASUREMENT_RESULT = [
  "pass",
  "fail",
  "unknown",
  "within_range",
  "out_of_range",
] as const;

export const KNOWLEDGE_PROPOSAL_TYPE = [
  "fault",
  "symptom",
  "diagnostic_procedure",
  "repair_procedure",
  "part",
  "measurement",
  "test_point",
  "document",
] as const;

export const KNOWLEDGE_PROPOSAL_STATUS = [
  "field_note",
  "proposed",
  "reviewed",
  "verified",
  "rejected",
] as const;

/** Normalize model identifier for deduplication and search. */
export function normalizeModelIdentifier(manufacturer: string, modelNumber: string): string {
  return `${manufacturer}${modelNumber}`.toLowerCase().replace(/[^a-z0-9]/g, "");
}

/** Normalize fault code for deduplication. */
export function normalizeFaultCode(code: string): string {
  return code.toLowerCase().replace(/[^a-z0-9]/g, "");
}

/** Normalize symptom label for deduplication. */
export function normalizeSymptomLabel(label: string): string {
  return label.toLowerCase().trim().replace(/\s+/g, " ");
}

/** Normalize a category or manufacturer name into a stable slug. */
export function slugifyName(value: string): string {
  return value
    .toLowerCase()
    .trim()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "");
}

