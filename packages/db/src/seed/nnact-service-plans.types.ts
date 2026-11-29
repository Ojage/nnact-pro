import type { BenefitConfig, Queryable } from "../index.js";

// The seed runs against the client or inside a transaction.
export type DbClient = Queryable;

export type PlanDef = {
  id: string;
  name: string;
  code: string;
  description: string;
  categoryId: string;
  coverageCategories: string[];
  coverageEquipmentTypes: string[];
  targetCustomerType: string;
  maxCoveredAssets: number | null;
  capacityLimits: { scope: string; label: string; max: number; unit: string }[];
  priceCents: number;
  setupFeeCents: number;
  billingFrequency: string;
  termMonths: number;
  autoRenew: boolean;
  renewalType: string;
  maintenanceFrequency: string;
  visitsPerTerm: number;
  primaryVisitType: string;
  activities: string[];
  checklistId: string | null;
  schedulingPriority: string;
  targetResponseHours: number | null;
  emergencyCalloutAllowance: number;
  emergencyCalloutCoverage: string;
  partsPolicy: string;
  partsDiscountPercent: number;
  partsAllowanceCents: number;
  consumablesPolicy: string;
  transportIncluded: boolean;
  benefits: BenefitConfig[];
};

// ────────────────────────────────────────────────────────────────────────────
// Checklist definitions
// ────────────────────────────────────────────────────────────────────────────
export type ChecklistDef = {
  id: string;
  name: string;
  categoryId: string;
  items: { id: string; label: string; required?: boolean }[];
};

// ────────────────────────────────────────────────────────────────────────────
// Demo agreements (instances against seeded customers/equipment)
// ────────────────────────────────────────────────────────────────────────────
export type AgreementDef = {
  id: string;
  customerIndex: number;
  planId: string;
  status: string;
  paymentStatus: string;
  startsDaysAgo: number;
  assetEquipmentIndexes: number[];
  completedVisits: number;
  visitsIncluded: number;
  notes?: string;
};
