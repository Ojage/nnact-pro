export interface DownloadedDocument {
  blob: Blob;
  filename: string;
}

export interface LoginResult {
  token: string;
  user: {
    id: string;
    name: string;
    email: string;
    role: string;
    orgId: string;
    mustChangePassword?: boolean;
    profilePictureUrl?: string | null;
    title?: string | null;
    about?: string | null;
  };
  mustChangePassword?: boolean;
}

/** One organization a person may work in (an identity's membership). */
export interface MembershipOption {
  membershipId: string;
  role: string;
  org: { id: string; name: string; publicId: string };
}

/** Sign-in succeeded for a person with several organizations: they must choose one. */
export interface OrganizationChoice {
  organizationRequired: true;
  memberships: MembershipOption[];
  selectionToken: string;
}

export interface OtpRequestResult {
  sent: boolean;
  devCode?: string;
  message?: string;
}

export type RegistrationStatusDTO = import("@nnact/shared").RegistrationStatusDTO;

export interface RegistrationBusinessInfo {
  city?: string;
  region?: string;
  address?: string;
  trades?: string[];
  teamSize?: string;
  timezone?: string;
}

export interface StartRegistrationInput {
  registrationKey: string;
  businessName: string;
  ownerName: string;
  phone: string;
  email?: string;
  password: string;
  locale: "en" | "fr";
  businessInfo: RegistrationBusinessInfo;
}

export interface RegistrationCompleteResult {
  token: string;
  user: LoginResult["user"];
  org: { id: string; publicId: string; name: string };
  branch: { publicId: string; name: string };
  onboarding: import("@nnact/shared").OnboardingStateDTO;
}

export type JobDTO = import("@nnact/shared").JobDTO;

export type CustomerDTO = import("@nnact/shared").CustomerDTO;

export type ActivityDTO = import("@nnact/shared").ActivityDTO;

export type ReportSummaryDTO = import("@nnact/shared").ReportSummaryDTO;

export type ArAgingReport = import("@nnact/shared").ArAgingReport;

export type EstimateConversionReport = import("@nnact/shared").EstimateConversionReport;

export type RevenueTrendReport = import("@nnact/shared").RevenueTrendReport;

export type TechnicianScorecardsReport = import("@nnact/shared").TechnicianScorecardsReport;

export type UserDTO = import("@nnact/shared").UserDTO;

export interface BranchRecordDTO {
  id: string;
  name: string;
  isDefault: boolean;
}

export interface BranchAccessDTO {
  userId: string;
  branchAccess: "all" | "specific";
  branchIds: string[];
}

export type RecurringJobDTO = import("@nnact/shared").RecurringJobDTO;

export type ServicePlanDTO = import("@nnact/shared").ServicePlanDTO;

export type ServiceCategoryDTO = import("@nnact/shared").ServiceCategoryDTO;

export type ServiceChecklistDTO = import("@nnact/shared").ServiceChecklistDTO;

export type ServiceAgreementDTO = import("@nnact/shared").ServiceAgreementDTO;

export type ServiceAgreementAssetDTO = import("@nnact/shared").ServiceAgreementAssetDTO;

export type ServiceVisitDTO = import("@nnact/shared").ServiceVisitDTO;

export type ServiceLocationDTO = import("@nnact/shared").ServiceLocationDTO;

export type BusinessSettingsDTO = import("@nnact/shared").BusinessSettings;

export interface OrgSettingsDTO {
  id: string;
  name: string;
  timezone: string;
  logoUrl?: string | null;
  brandColor: string;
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
  documentTerms?: string[];
  removeOpenFieldProAttribution: boolean;
  businessSettings: BusinessSettingsDTO;
  updatedAt?: string;
  createdAt?: string;
}

export interface CatalogItemDTO {
  id: string;
  orgId: string;
  categoryId: string;
  name: string;
  description?: string | null;
  priceCents: number;
  costCents: number;
  taxable: boolean;
  active: boolean;
  createdAt: string;
}

export interface Appointment {
  id: string;
  jobId: string;
  technicianId: string | null;
  startsAt: string;
  endsAt: string;
}

export interface Invoice {
  id: string;
  jobId: string;
  number: string;
  status: import("@nnact/shared").InvoiceStatus;
  total: number;
  pricing?: import("@nnact/shared").PricingSnapshot | null;
  dueAt?: string | null;
  createdAt?: string;
}

export interface EstimateOptionLineItem {
  id: string;
  optionId: string;
  description: string;
  quantity: number;
  unitPrice: number;
  unitCost: number;
  unit: string | null;
  createdAt: string;
}

export interface EstimateOption {
  id: string;
  estimateId: string;
  label: string;
  position: number;
  total: number;
  pricing?: import("@nnact/shared").PricingSnapshot | null;
  lineItems: EstimateOptionLineItem[];
}

export interface Estimate {
  id: string;
  orgId: string;
  jobId: string;
  number: string;
  total: number;
  pricing?: import("@nnact/shared").PricingSnapshot | null;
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

export interface LineItem {
  id: string;
  jobId: string;
  description: string;
  quantity: number;
  unitPrice: number;
  unitCost: number;
  createdAt: string;
}

export interface EstimateDetail extends Estimate {
  lineItems: LineItem[];
  options: EstimateOption[];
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

export interface Review {
  id: string;
  orgId: string;
  jobId: string;
  rating: number;
  comment?: string | null;
  createdAt: string;
}

export interface ReviewList {
  reviews: Review[];
  average: number;
  count: number;
}

export interface PhotoRecord {
  id: string;
  orgId: string;
  jobId: string;
  objectKey: string;
  contentType: string;
  fileName: string | null;
  fileSize: number | null;
  uploadedAt: string;
  createdAt: string;
}

export interface Payment {
  id: string;
  orgId: string;
  invoiceId: string;
  amount: number;
  method: string;
  reference?: string | null;
  paidAt: string;
}

export interface InvoiceLineItem {
  id: string;
  invoiceId: string;
  description: string;
  quantity: number;
  unitPrice: number;
  unitCost: number;
  position: number;
  createdAt: string;
}

export interface InvoiceDetail extends Invoice {
  lineItems: InvoiceLineItem[];
  payments: Payment[];
}

export interface NotificationDTO {
  id: string;
  orgId: string;
  userId: string;
  type: string;
  title: string;
  body?: string | null;
  link?: string | null;
  read: boolean;
  createdAt: string;
}

export interface SearchResults {
  jobs: { id: string; title: string; status: string }[];
  customers: { id: string; name: string }[];
  invoices: { id: string; number: string; status: string }[];
}

export interface EquipmentDTO {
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

export interface PluginCatalogEntry {
  id: string;
  slug: string;
  name: string;
  description: string | null;
  version: string;
  author: string | null;
  iconUrl: string | null;
  events: string[];
  scopes: string[];
  transform: string;
  firstParty: boolean;
  installed: boolean;
  installId: string | null;
  enabled: boolean;
}

export interface PluginInstall {
  id: string;
  pluginId: string;
  slug?: string;
  name?: string;
  enabled: boolean;
  config: Record<string, unknown>;
  webhookUrl: string | null;
  installedAt?: string;
}

export interface PluginEvent {
  id: string;
  orgId: string;
  installId: string;
  kind: string;
  status: string;
  attempts: number;
  responseStatus: number | null;
  error: string | null;
  deliveredAt: string | null;
  createdAt: string;
}

export type PortalLinkScope = import("@nnact/shared").PortalLinkScope;

export interface PortalLinkDTO {
  id: string;
  customerId: string;
  tokenPrefix: string;
  scopes: PortalLinkScope[];
  expiresAt: string | null;
  revokedAt: string | null;
  lastUsedAt: string | null;
  sentCount: number;
  lastSentAt: string | null;
  createdAt: string;
}

export interface StoredDocumentDTO {
  id: string;
  kind: "invoice" | "estimate";
  documentId: string;
  filename: string;
  mime: string;
  sizeBytes: number;
  sha256: string;
  createdAt: string;
}

export interface DocumentHubEntryDTO {
  kind: "invoice" | "estimate";
  documentId: string;
  number: string;
  status: string;
  total: number;
  customerName: string | null;
  customerId: string | null;
  jobId: string;
  jobTitle: string | null;
  createdAt: string;
  stored: StoredDocumentDTO | null;
  emailsSent: number;
  lastEmailAt: string | null;
  lastEmailStatus: "pending" | "sent" | "failed" | null;
}

export interface MessageLogDTO {
  id: string;
  kind: "invoice" | "estimate";
  documentId: string;
  customerId: string;
  recipient: string;
  subject: string;
  body: string;
  status: "pending" | "sent" | "failed";
  attempts: number;
  messageId: string | null;
  error: string | null;
  sentAt: string | null;
  lastAttemptAt: string | null;
  createdAt: string;
}

export interface EmailPreviewDTO {
  to: string;
  recipientName: string;
  subject: string;
  body: string;
}

export interface EmailAttachmentInfo {
  filename: string;
  sizeBytes: number;
}

export interface PortalSessionDTO {
  org: {
    id: string;
    name: string;
    logoUrl?: string | null;
    publicEmail?: string | null;
    publicPhone?: string | null;
    publicAddress?: string | null;
    sponsorEnabled?: boolean;
  };
  customer: { name: string; email?: string | null; phone?: string | null };
  views: PortalLinkScope[];
  balance: {
    invoices: Array<{ id: string; number: string; total: number; paid: number; remaining: number; dueAt: string | null }>;
    totalRemaining: number;
    paymentInstructions: string;
  };
  checkout: { available: boolean; totalRemaining: number };
  receipts: Array<{
    id: string;
    number: string;
    total: number;
    paidAt: string | null;
    payments: Array<{ amount: number; method: string; paidAt: string }>;
  }>;
  servicePlans: Array<{
    id: string;
    planName: string;
    status: string;
    visitsIncluded: number;
    visitsCompleted: number;
    renewsAt: string | null;
    nextVisit: { title: string; dueAt: string | null; status: string } | null;
  }>;
  estimates: import("@nnact/shared").PortalEstimateDTO[];
  serviceHistory: import("@nnact/shared").PortalServiceHistoryDTO[];
}

export interface SmsSettingsRow {
  id: string;
  name: string;
  baseUrl: string | null;
  legacyBaseUrl: string | null;
  username: string | null;
  usernameMasked: string | null;
  passwordMasked: string | null;
  apiKeyMasked: string | null;
  senderId: string | null;
  isActive: boolean;
  providerType: string;
  createdAt: string;
  updatedAt: string;
}

export interface SmsSettingsDTO {
  configured: boolean;
  provider: string;
  settings: SmsSettingsRow[];
}

export interface SmsTestResultDTO {
  ok: boolean;
  provider: string;
  to: string;
  carrier: string | null;
  carrierLabel: string | null;
  smsId: string | null;
  creditsUsed: number | null;
  message: string;
}

/** What the desktop app asks for when it opens the browser to sign in. */
export interface DesktopAuthorizationRequest {
  codeChallenge: string;
  codeChallengeMethod: "S256";
  redirectUri: string;
  deviceName: string;
  platform: "windows" | "linux" | "macos";
}

export interface DesktopAuthorizationGrant {
  code: string;
  redirectUri: string;
}
