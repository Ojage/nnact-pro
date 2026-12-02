import type { CurrencyCode } from "./currency.js";
import type { ComebackSettings } from "./comeback.js";

export type DocumentFormat = "email" | "envelope";

export type InvoiceDueTerm = "on_receipt" | "work_start" | "work_completion" | "net_days";

export type EstimateApprovalMode = "single_option" | "multiple_options";

export type DepositMode = "none" | "fixed" | "percent";

export interface BusinessHoursSettings {
  timezone: string;
  workDays: string[];
  startTime: string;
  endTime: string;
}

export interface InvoiceVisibilitySettings {
  showBusinessInfo: boolean;
  showCustomerInfo: boolean;
  showJobInfo: boolean;
  showLineItems: boolean;
  showLineItemPrices: boolean;
  showPayments: boolean;
  showBalance: boolean;
}

export interface InvoiceSettings {
  dueTerm: InvoiceDueTerm;
  netDays: number;
  format: DocumentFormat;
  defaultMessage: string;
  paymentInstructions: string;
  reminderDays: number[];
  visibility: InvoiceVisibilitySettings;
}

export interface EstimateVisibilitySettings {
  showBusinessInfo: boolean;
  showCustomerInfo: boolean;
  showJobInfo: boolean;
  showLineItems: boolean;
  showLineItemPrices: boolean;
  showOptionSummary: boolean;
}

export interface EstimateSettings {
  expirationDays: number;
  approvalMode: EstimateApprovalMode;
  signatureRequired: boolean;
  depositMode: DepositMode;
  depositValue: number;
  format: DocumentFormat;
  defaultMessage: string;
  optionLabels: [string, string, string];
  /** Default single-option label used when approvalMode is "single_option". */
  singleOptionLabel: string;
  /**
   * Default payment terms printed on the estimate. Kept as text so
   * organizations use their own wording without code changes.
   */
  paymentTerms: string;
  /** Default workmanship/parts warranty clause. Printed only when configured. */
  warrantyTerms: string;
  /**
   * Default exclusions/assumptions clause. Never implies coverage the
   * estimate does not actually include.
   */
  defaultExclusions: string;
  visibility: EstimateVisibilitySettings;
}

export interface PaymentSettings {
  onlinePaymentsEnabled: boolean;
  allowManualCash: boolean;
  allowManualCheck: boolean;
  allowManualCard: boolean;
  allowPartialPayments: boolean;
  tipsEnabled: boolean;
}

export interface TaxProfile {
  id: string;
  name: string;
  /** Tax rate in basis points (0–10000, i.e. 0%–100%). */
  rateBps: number;
  isDefault: boolean;
}

export type DiscountType = "fixed" | "percent";

export interface SavedDiscount {
  id: string;
  name: string;
  type: DiscountType;
  /** Fixed discounts: cents. Percent discounts: basis points (0–10000). */
  value: number;
}

/**
 * Immutable pricing breakdown captured when a document total is computed.
 * Stored on invoices, estimates, and estimate options so later settings
 * changes never rewrite issued numbers.
 */
export interface PricingSnapshot {
  /** Sum of line totals before adjustments (cents). */
  subtotal: number;
  /** Discount amount applied (cents). */
  discount: number;
  /** Tax amount applied to the discounted subtotal (cents). */
  tax: number;
  /** subtotal - discount + tax (cents). */
  total: number;
  /** Rate that produced the tax (basis points). */
  taxRateBps: number;
  taxProfileId: string | null;
  taxLabel: string;
  discountId: string | null;
  discountLabel: string;
  discountType: DiscountType | null;
}

export interface TaxSettings {
  taxEnabled: boolean;
  taxLabel: string;
  defaultTaxRateBps: number;
  taxProfiles: TaxProfile[];
  discountsEnabled: boolean;
  defaultDiscountLabel: string;
  discounts: SavedDiscount[];
}

export interface MessageSettings {
  invoiceEmailSubject: string;
  invoiceEmailBody: string;
  estimateEmailSubject: string;
  estimateEmailBody: string;
  reviewRequestBody: string;
  portalLinkSubject: string;
  portalLinkBody: string;
}

export interface NumberingSettings {
  invoicePrefix: string;
  invoiceNextNumber: number;
  estimatePrefix: string;
  estimateNextNumber: number;
  jobPrefix: string;
  jobNextNumber: number;
  expensePrefix: string;
  expenseNextNumber: number;
  billPrefix: string;
  billNextNumber: number;
  advancePrefix: string;
  advanceNextNumber: number;
  reimbursementPrefix: string;
  reimbursementNextNumber: number;
  comebackPrefix: string;
  comebackNextNumber: number;
}

export interface PortalSettings {
  enabled: boolean;
  showSponsorSlot: boolean;
  allowEstimateApproval: boolean;
  allowInvoicePayment: boolean;
  allowServiceHistory: boolean;
}

export interface BusinessSettings {
  /** ISO 4217 currency used for estimates, invoices, payments, and emails. */
  currency: CurrencyCode;
  businessHours: BusinessHoursSettings;
  serviceAreas: string[];
  invoice: InvoiceSettings;
  estimate: EstimateSettings;
  payments: PaymentSettings;
  taxes: TaxSettings;
  messages: MessageSettings;
  numbering: NumberingSettings;
  portal: PortalSettings;
  comeback: ComebackSettings;
}
