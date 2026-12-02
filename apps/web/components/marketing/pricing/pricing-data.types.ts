export type BillingCycle = "monthly" | "annual";

export type PlanId = "community" | "pro" | "business" | "enterprise";

export interface PricingPlan {
  id: PlanId;
  tag: string;
  /** Tailwind classes for the tag pill. */
  tagClass: string;
  audience: string;
  /** XAF per month for each billing cycle; null means custom. */
  monthlyXaf: { monthly: number; annual: number } | null;
  priceNote: { monthly: string; annual: string };
  cta: { label: string; href: string };
  featured?: boolean;
  listTitle: string;
  highlights: string[];
}

/** A cell in the comparison table: included, not included, or a short value. */
export type CompareValue = boolean | string;

export interface CompareRow {
  label: string;
  hint?: string;
  values: Record<PlanId, CompareValue>;
}

export interface CompareGroup {
  title: string;
  rows: CompareRow[];
}

export interface FaqItem {
  question: string;
  answer: string;
}

export interface PlanCardProps {
  plan: PricingPlan;
  cycle: BillingCycle;
}

export interface RoiInputs {
  technicians: number;
  jobsPerTechnicianWeek: number;
  averageJobXaf: number;
  paperworkHoursDay: number;
}

export interface RoiField {
  key: keyof RoiInputs;
  label: string;
  min: number;
  max: number;
  step: number;
  unit: (value: number) => string;
}

export interface CompareCellProps {
  value: CompareValue;
}
