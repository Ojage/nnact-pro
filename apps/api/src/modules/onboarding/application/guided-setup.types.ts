import type { BusinessSettings } from "@nnact/shared";

export type GuidedStepId = "business_info" | "services" | "labour_rates" | "working_hours" | "service_areas" | "payment_methods" | "documents";

export interface GuidedSetupDTO {
  org: {
    name: string;
    shortName: string | null;
    publicPhone: string | null;
    publicEmail: string | null;
    publicAddress: string | null;
    registrationNumber: string | null;
    timezone: string;
  };
  settings: BusinessSettings;
  services: Array<{ name: string; category: string | null; price: number | null }>;
  labourRates: { hourlyRate: number | null; calloutFee: number | null };
  paymentMethods: { cash: boolean; mobileMoney: boolean; card: boolean; bankTransfer: boolean };
}
