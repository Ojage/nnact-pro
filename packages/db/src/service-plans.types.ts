// ────────────────────────────────────────────────────────────────────────────
// Reusable service checklists (e.g. "HVAC Preventive", "Generator PM")
// ────────────────────────────────────────────────────────────────────────────
export interface ChecklistItem {
  id: string;
  label: string;
  required?: boolean;
}

// ────────────────────────────────────────────────────────────────────────────
// Service plan templates. A plan is configuration, not a contract.
// ────────────────────────────────────────────────────────────────────────────
export interface BenefitConfig {
  key: string;
  label: string;
  details?: string;
  custom?: boolean;
}

export interface CapacityLimit {
  scope: "ac_capacity" | "generator_capacity" | "cold_room_size" | "refrigeration_capacity" | "other";
  label: string;
  max: number;
  unit: string;
}

// ────────────────────────────────────────────────────────────────────────────
// Customer service agreements — instances of a plan, with a frozen snapshot.
// A custom agreement can exist without a template (planId null).
// ────────────────────────────────────────────────────────────────────────────
/** Configuration frozen at subscription time — see Business Rule #4. */
export interface AgreementSnapshot {
  planId: string | null;
  planName: string;
  priceCents: number;
  billingFrequency: string;
  setupFeeCents: number;
  termMonths: number;
  autoRenew: boolean;
  renewalType: string;
  renewalReminders: number[];
  maintenanceFrequency: string;
  visitsPerTerm: number;
  primaryVisitType: string;
  activities: string[];
  maxCoveredAssets: number | null;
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
}

// ────────────────────────────────────────────────────────────────────────────
// Service visits — the scheduled preventive maintenance & service record.
// ────────────────────────────────────────────────────────────────────────────
export interface VisitPart {
  name: string;
  quantity: number;
  costCents: number;
}
