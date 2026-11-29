import type { BenefitConfigDTO, CapacityLimitDTO, ServiceCategoryDTO, ServiceChecklistDTO, ServicePlanDTO } from "@nnact/shared";

export interface PlanForm {
  status: ServicePlanDTO["status"];
  planType: ServicePlanDTO["planType"];
  name: string;
  code: string;
  description: string;
  internalNotes: string;
  categoryId: string;
  coverageCategories: string[];
  coverageEquipmentTypes: string[];
  targetCustomerType: ServicePlanDTO["targetCustomerType"];
  maxCoveredAssets: string;
  capacityLimits: CapacityLimitDTO[];
  pricingModel: ServicePlanDTO["pricingModel"];
  price: string;
  billingFrequency: ServicePlanDTO["billingFrequency"];
  setupFee: string;
  termMonths: string;
  autoRenew: boolean;
  renewalType: ServicePlanDTO["renewalType"];
  renewalRemindersDays: string;
  maintenanceFrequency: ServicePlanDTO["maintenanceFrequency"];
  visitsPerTerm: string;
  primaryVisitType: ServicePlanDTO["primaryVisitType"];
  activities: string[];
  checklistId: string;
  schedulingPriority: ServicePlanDTO["schedulingPriority"];
  targetResponseHours: string;
  emergencyCalloutAllowance: string;
  emergencyCalloutCoverage: ServicePlanDTO["emergencyCalloutCoverage"];
  partsPolicy: ServicePlanDTO["partsPolicy"];
  partsDiscountPercent: string;
  partsAllowance: string;
  consumablesPolicy: ServicePlanDTO["consumablesPolicy"];
  transportIncluded: boolean;
  benefits: BenefitConfigDTO[];
}

export interface PlanEditorProps {
  plan?: ServicePlanDTO | null;
  categories: ServiceCategoryDTO[];
  checklists: ServiceChecklistDTO[];
  onCancel: () => void;
  onSaved: (plan: ServicePlanDTO) => void;
}
