import type { ChannelPublicationDTO, ChannelVariantDTO, ContentItemDTO, ContentSeoMetadata, ContentStatus, ContentType, ContentVersionDTO, ContentVisibility } from "@nnact/shared";

// ── Local DTOs (mirror apps/web/lib/api.ts; kept out of shared intentionally) ──
export interface OfficeEquipment {
  id: string;
  orgId: string;
  customerId: string;
  type: string;
  make?: string | null;
  model?: string | null;
  serialNumber?: string | null;
  installDate?: string | null;
  warrantyExpiry?: string | null;
  notes?: string | null;
  createdAt: string;
}

export interface OfficeEstimate {
  id: string;
  orgId: string;
  jobId: string;
  number: string;
  total: number;
  accepted: boolean;
  expiresAt?: string | null;
  acceptedAt?: string | null;
  acceptedByName?: string | null;
  acceptedMethod?: "signature" | "electronic" | "office_approve" | "office_accept" | null;
  status: "draft" | "sent" | "approved" | "declined" | "expired";
  selectedOptionId?: string | null;
  signatureName?: string | null;
  sentAt?: string | null;
  declinedAt?: string | null;
  copiedToJobAt?: string | null;
  revision?: number;
  scope?: string | null;
  internalNotes?: string | null;
  recommendations?: string | null;
  exclusions?: string | null;
  createdAt: string;
}

export interface OfficeInvoice {
  id: string;
  jobId: string;
  number: string;
  status: string;
  total: number;
  dueAt?: string | null;
  createdAt?: string;
}

export interface OfficeEstimateOption {
  id: string;
  estimateId: string;
  label: string;
  recommended: boolean;
  position: number;
  total: number;
  pricing?: { subtotal?: number; discount?: number; tax?: number; total?: number; taxLabel?: string; discountLabel?: string } | null;
  lineItems: Array<{ id: string; description: string; quantity: number; unitPrice: number; unit: string | null }>;
}

export interface OfficeEstimateDetail extends OfficeEstimate {
  options: OfficeEstimateOption[];
  lineItems: Array<{ id: string; description: string; quantity: number; unitPrice: number; unit: string | null }>;
  pricing?: { subtotal?: number; discount?: number; tax?: number; total?: number; taxLabel?: string; discountLabel?: string } | null;
  termsAndConditions?: string[] | null;
  warnings?: {
    identicalOptions: boolean;
    identicalOptionMessage: string | null;
    scopeGaps: string[];
  };
  deposit?: {
    requiredCents: number;
    collectedCents: number;
    remainingCents: number;
    collected: boolean;
    invoice: { id: string; number: string; status: string } | null;
  };
}

export interface OfficeInvoiceLine {
  id: string;
  description: string;
  quantity: number;
  unitPrice: number;
  unitCost: number;
  position: number;
}

export interface OfficeInvoicePayment {
  id: string;
  invoiceId: string;
  amount: number;
  method: string;
  reference?: string | null;
  paidAt: string;
}

export interface OfficeInvoiceDetail extends OfficeInvoice {
  lineItems: OfficeInvoiceLine[];
  payments: OfficeInvoicePayment[];
}

export interface OfficeAppointment {
  id: string;
  jobId: string;
  technicianId: string | null;
  startsAt: string;
  endsAt: string;
  createdAt: string;
}

export interface OfficeOrgSettings {
  id: string;
  name: string;
  timezone: string;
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
  businessSettings: Record<string, unknown>;
}

// ── Content automation (owner-managed) ──
// Mirrors the web Content Studio (/content, /content/[id], /publications) and
// the owner-only /newsletter and /ai surfaces. Rich-text authoring stays on the
// web (BlockNote); mobile manages the lifecycle, per-channel copy, and delivery
// status, which is what field owners actually need away from a desk.
export interface ContentListResult {
  items: ContentItemDTO[];
  total: number;
}

export interface ContentDetailResult extends ContentItemDTO {
  variants: ChannelVariantDTO[];
  versions: ContentVersionDTO[];
  publications: ChannelPublicationDTO[];
}

export interface ContentListFilters {
  skip?: number;
  take?: number;
  status?: ContentStatus | "";
  type?: ContentType | "";
  search?: string;
}

export interface ContentWriteInput {
  title?: string;
  summary?: string | null;
  body?: string;
  type?: ContentType;
  visibility?: ContentVisibility;
  language?: string;
  categoryId?: string | null;
  /**
   * Names, not ids: the route resolves them via ensureTags and the API does
   * not accept tag ids. Sending `tagIds` is silently dropped by the schema.
   */
  tagNames?: string[];
  seo?: Partial<ContentSeoMetadata>;
}

export interface NewsletterSubscriberDTO {
  id: string;
  email: string;
  name?: string | null;
  phone?: string | null;
  status: "subscribed" | "unsubscribed" | "bounced";
  source?: string | null;
  channels?: string[] | null;
  verifiedAt?: string | null;
  unsubscribedAt?: string | null;
  createdAt: string;
}
