import type { InvoiceStatus } from "@nnact/shared";

export interface PaymentApplication {
  paidSoFar: number; // cents, after applying this payment
  status: InvoiceStatus;
  remaining: number; // cents still owed (never negative)
  overpaid: number; // cents paid beyond the total (for refunds/credit)
}

export type PaymentMethod = "manual" | "cash" | "check" | "card";

export interface PaymentRules {
  /** Payment methods the organization accepts, always including `manual`. */
  acceptedMethods: PaymentMethod[];
  /** Whether partial payments are allowed; when false the balance must be settled in full. */
  allowPartial: boolean;
}

export interface InvoiceLineInput {
  quantity: number;
  unitPrice: number;
}
