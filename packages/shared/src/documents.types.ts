import type { CurrencyCode } from "./currency.js";
import type { BusinessSettings } from "./business-settings.js";

export type FieldDocumentKind = "estimate" | "invoice" | "receipt" | "work_order" | "service_plan";

export type DocumentMoney = number;

export interface FieldDocumentBranding {
  companyName: string;
  logoUrl?: string;
  brandColor?: string;
  footerText?: string;
  publicEmail?: string | null;
  publicPhone?: string | null;
  publicAddress?: string | null;
  /** e.g. "TPPRR/RC/BUA/2024/B/09" — printed under the logo, above address/contact. */
  registrationNumber?: string | null;
  removeOpenFieldProAttribution?: boolean;
}

export interface FieldDocumentLineItem {
  description: string;
  quantity: number;
  unitPriceCents: DocumentMoney;
  /** e.g. "No.", "LS", "hrs", "m" — printed in the Unit column. */
  unit?: string | null;
}

export interface FieldDocumentOption {
  id: string;
  label: string;
  selected?: boolean;
  lineItems: FieldDocumentLineItem[];
  pricing?: DocumentPricing;
}

/** Durable pricing breakdown captured when the document total was computed. */
export interface DocumentPricing {
  subtotalCents: number;
  discountCents: number;
  taxCents: number;
  totalCents: number;
  taxLabel?: string;
  discountLabel?: string;
}

/** Fully programmatic sign-off block — never hardcoded per document. */
export interface DocumentSignatory {
  name?: string | null;
  /** Defaults to "Authorized Signatory" */
  title?: string | null;
  signatureImageUrl?: string | null;
  stampImageUrl?: string | null;
}

/** A verified appliance/equipment linked to the work, shown on the estimate. */
export interface DocumentEquipment {
  type?: string | null;
  make?: string | null;
  model?: string | null;
  serialNumber?: string | null;
  capacity?: string | null;
  location?: string | null;
  notes?: string | null;
}

export interface FieldDocumentData {
  kind: FieldDocumentKind;
  number: string;
  status?: string;
  issuedAt?: string;
  dueAt?: string | null;
  customerName: string;
  customerEmail?: string | null;
  customerPhone?: string | null;
  /** Customer/clinic/company name shown under "Prepared for". */
  company?: string | null;
  /** Service address when known. */
  customerAddress?: string | null;
  /** The job's on-site service location, shown in the "Regarding" block. */
  serviceAddress?: string | null;
  jobTitle?: string;
  /** Job / diagnostic reference printed next to the work. */
  reference?: string | null;
  /** Bold subtitle under the header, e.g. "HOME APPLIANCE REPAIRS AND MAINTENANCE". */
  category?: string | null;
  notes?: string | null;
  lineItems: FieldDocumentLineItem[];
  options?: FieldDocumentOption[];
  paymentsCents?: DocumentMoney;
  pricing?: DocumentPricing;
  branding: FieldDocumentBranding;
  /** Numbered terms & conditions, rendered as an ordered list. */
  termsAndConditions?: string[] | null;
  signatory?: DocumentSignatory | null;
  /** Customer-facing scope-of-work bullets. Never contains internal shorthand. */
  scope?: string[] | null;
  recommendations?: string | null;
  equipment?: DocumentEquipment[];
  revision?: number | null;
  accepted?: boolean;
  acceptedByName?: string | null;
  acceptedAt?: string | null;
  /** How the estimate was accepted: customer signature/electronic, or office staff recording approval. */
  acceptedMethod?: "signature" | "electronic" | "office_approve" | "office_accept" | null;
  selectedOptionLabel?: string | null;
  deposit?: { requiredCents: number; balanceCents: number; label: string };
  /** Display currency (defaults to XAF). Mirrors the org business setting. */
  currency?: CurrencyCode;
  presentation?: {
    format?: "email" | "envelope";
    showBusinessInfo?: boolean;
    showLineItemPrices?: boolean;
    showPayments?: boolean;
    showBalance?: boolean;
    /** Show the big "TOTAL: <amount>" line + amount-in-words. */
    showAmountInWords?: boolean;
  };
}

// ── Durable document data assembly ──
// Shared by the web preview (HTML) and the API (PDF generation + email
// attachment) so a customer document never differs between the two surfaces.
export interface DocumentCustomerLike {
  name: string;
  email?: string | null;
  phone?: string | null;
  address?: string | null;
  company?: string | null;
}

export interface DocumentEquipmentLike {
  type?: string | null;
  make?: string | null;
  model?: string | null;
  serialNumber?: string | null;
  capacity?: string | null;
  location?: string | null;
}

export interface DocumentJobLike {
  title: string;
  description?: string | null;
  number?: string | null;
  serviceAddress?: string | null;
}

export interface DocumentLineItemLike {
  description: string;
  quantity: number;
  unitPrice: number;
  unit?: string | null;
}

export interface DocumentInvoiceLike {
  number: string;
  status: string;
  dueAt?: string | Date | null;
  createdAt?: string | Date | null;
  payments?: { amount: number }[];
  pricing?: DocumentPricingInput | null;
}

export interface DocumentEstimateLike {
  id: string;
  number?: string;
  accepted: boolean;
  expiresAt?: string | Date | null;
  acceptedAt?: string | Date | null;
  acceptedByName?: string | null;
  createdAt?: string | Date | null;
  status?: string;
  selectedOptionId?: string | null;
  signatureName?: string | null;
  pricing?: DocumentPricingInput | null;
  /** Customer-facing scope-of-work copy. Never technician shorthand. */
  scope?: string | null;
  recommendations?: string | null;
  exclusions?: string | null;
  paymentTerms?: string | null;
  warrantyTerms?: string | null;
  /** Overrides the org's estimate validity policy for this document. */
  validityDays?: number | null;
  revision?: number | null;
  acceptedMethod?: "signature" | "electronic" | "office_approve" | "office_accept" | null;
  options?: Array<{ id: string; label: string; lineItems: DocumentLineItemLike[]; pricing?: DocumentPricingInput | null }>;
}

export interface DocumentOrgLike {
  name?: string | null;
  logoUrl?: string | null;
  brandColor?: string | null;
  documentFooter?: string | null;
  publicEmail?: string | null;
  publicPhone?: string | null;
  publicAddress?: string | null;
  registrationNumber?: string | null;
  documentCategory?: string | null;
  signatoryName?: string | null;
  signatoryTitle?: string | null;
  signatureUrl?: string | null;
  stampUrl?: string | null;
  documentTerms?: string[] | null;
  removeOpenFieldProAttribution?: boolean;
  businessSettings?: BusinessSettings | null;
}

/** Raw stored snapshot shape accepted by documentPricing (PricingSnapshot-compatible). */
export type DocumentPricingInput = {
  subtotal?: number;
  discount?: number;
  tax?: number;
  total?: number;
  taxLabel?: string;
  discountLabel?: string;
};
