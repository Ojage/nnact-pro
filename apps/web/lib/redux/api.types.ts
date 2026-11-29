import type { ChannelPublicationDTO, ChannelVariantDTO, ContentItemDTO, ContentVersionDTO, GrowthCampaignPurpose, GrowthCampaignStatus, GrowthDuplicateMatchDTO, GrowthOutboundStatus, GrowthProspectLifecycle, GrowthProspectSource, GrowthRecipientStatus, JobDTO, JobDraft, PublishingChannel } from "@nnact/shared";
import type { RepairBrainSearchResults } from "@/lib/repair-brain-api";

/** Query parameters accepted by GET /api/growth/prospects. */
export interface GrowthProspectListParams {
  q?: string;
  lifecycle?: GrowthProspectLifecycle;
  source?: GrowthProspectSource;
  assignedTo?: string;
  city?: string;
  includeMerged?: boolean;
  limit?: number;
  offset?: number;
}

// ── DTOs (list/detail shapes not exported from the legacy api client) ──
export interface AppointmentDTO {
  id: string;
  jobId: string;
  technicianId: string | null;
  startsAt: string;
  endsAt: string;
}

export interface LineItemDTO {
  id: string;
  jobId: string;
  description: string;
  quantity: number;
  unitPrice: number;
  unitCost: number;
  createdAt: string;
}

export interface PhotoRecordDTO {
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

export interface CoreSearchResults {
  jobs: { id: string; title: string; status: string }[];
  customers: { id: string; name: string; email: string | null; phone: string | null }[];
  team: { id: string; name: string; email: string; role: string; title?: string | null; profilePictureUrl?: string | null }[];
  invoices: { id: string; number: string; status: string }[];
  estimates: { id: string; number: string; status: string }[];
  appointments: { id: string; jobId: string; jobTitle: string; startsAt: string }[];
  equipment: { id: string; label: string; serialNumber: string | null }[];
  servicePlans: { id: string; name: string }[];
  repairBrain: RepairBrainSearchResults;
}

export interface ProposalRow {
  id: string;
  title: string;
  proposalType: string;
  status: string;
  createdAt: string;
}

export interface NewsletterSubscriberDTO {
  id: string;
  orgId: string;
  email: string;
  name: string | null;
  phone: string | null;
  channels: string[];
  source: string;
  status: "subscribed" | "unsubscribed" | "bounced";
  verifiedAt: string | null;
  unsubscribedAt: string | null;
  createdAt: string;
  updatedAt: string;
}

export interface NewsletterSubscribersResponseDTO {
  subscribers: NewsletterSubscriberDTO[];
  total: number;
}

export interface UpdateNewsletterSubscriberPayload {
  status: "subscribed" | "unsubscribed" | "bounced";
}

// ── Content Studio DTOs ──
export interface ContentDetailDTO extends ContentItemDTO {
  variants: ChannelVariantDTO[];
  versions: ContentVersionDTO[];
  publications: ChannelPublicationDTO[];
}

export interface ContentListResponseDTO {
  items: ContentItemDTO[];
  total: number;
}

export interface CreateContentPayload {
  type: string;
  title: string;
  summary?: string | null;
  body?: string;
  bodyDocument?: unknown[] | null;
  categoryId?: string | null;
  tagNames?: string[];
  visibility?: string;
  language?: string;
  featuredMediaId?: string | null;
}

export interface PublishOutcomeDTO {
  contentId: string;
  status: string;
  publications: ChannelPublicationDTO[];
}

export interface ConnectionDTO {
  id: string;
  channel: PublishingChannel;
  status: string;
  accountName?: string | null;
  accountId?: string | null;
  lastValidatedAt?: string | null;
  tokenExpiresAt?: string | null;
  lastError?: string | null;
  metadata?: Record<string, unknown>;
  capabilities: {
    channel: PublishingChannel;
    supportsScheduling: boolean;
    supportsText: boolean;
    supportsImages: boolean;
    supportsVideo: boolean;
    maxTextLength: number;
  };
}

export interface ConnectionsResponseDTO {
  channels: PublishingChannel[];
  connections: ConnectionDTO[];
}

export interface AiUsageBucket {
  calls: number;
  inputTokens: number;
  outputTokens: number;
  images: number;
  costCents: number;
}

export interface AiUsageDailyPoint {
  date: string;
  calls: number;
  images: number;
  costCents: number;
  inputTokens: number;
  outputTokens: number;
}

export interface AiUsageGroup {
  key: string;
  calls: number;
  images: number;
  costCents: number;
  inputTokens: number;
  outputTokens: number;
}

export interface AiUsageAnalyticsPayload {
  today: AiUsageBucket;
  month: AiUsageBucket;
  byProvider: Record<string, AiUsageBucket>;
  todaySpend: number;
  monthSpend: number;
  dailyBudgetCents: number;
  monthlyBudgetCents: number;
  analytics: {
    daily: AiUsageDailyPoint[];
    byTask: AiUsageGroup[];
    byModel: AiUsageGroup[];
  };
}

export interface DraftJobDTO extends JobDTO {
  draft: JobDraft | null;
  confidence: JobDraft["confidence"] | null;
  agentDraft?: boolean;
  agentConversationId?: string | null;
  agentRejectedAt?: string | null;
  agentRejectionReason?: string | null;
}

export interface GrowthProspectSearchRowDTO {
  id: string;
  companyName: string;
  city: string | null;
  country: string | null;
  sectorSlug: string | null;
  fitScore: number | null;
  fitSummary: string | null;
  fitEvidence: unknown;
  emailVerificationStatus: string | null;
  rejectedAt: string | null;
  rejectReason: string | null;
  lifecycle: string;
  source: string;
  createdAt: string;
}

export interface GrowthSenderHealthRowDTO {
  senderId: string;
  displayName: string;
  email: string;
  verificationState: string;
  coldApproved: boolean;
  sent30d: number;
  failed30d: number;
  blocked30d: number;
  bounceSignals: number;
  alerts: string[];
}

export interface GrowthCampaignPreviewDTO {
  campaign: { id: string; name: string; status: string; purpose: string; timezone: string; language: string | null };
  sender: {
    displayName: string;
    email: string;
    roleTitle: string | null;
    verificationState: string;
    coldApproved: boolean;
    replyToEmail: string | null;
  } | null;
  coldTransportReady: boolean;
  approvedFactCount: number;
  steps: { stepNumber: number; delayDays: number; subject: string; bodyText: string }[];
  samples: {
    recipientId: string;
    companyName: string;
    city: string | null;
    to: string | null;
    fitSummary: string | null;
    fitEvidence: unknown;
    rendered: { from: string | null; replyTo: string | null; subject: string; bodyText: string } | null;
    warning: string | null;
  }[];
}

/** Response of GET /api/growth/prospects/duplicates/check. */
export interface GrowthDuplicateCheckDTO {
  matches: GrowthDuplicateMatchDTO[];
  /** True when a match rests on a shared identifier, not just a similar name. */
  blocking: boolean;
}

export interface GrowthMeetingDTO {
  id: string;
  orgId: string;
  opportunityId: string | null;
  prospectId: string | null;
  /** ISO timestamp. */
  scheduledAt: string;
  location: string | null;
  status: string;
  notes: string | null;
  createdBy: string | null;
  createdAt: string;
  updatedAt: string;
}

// ── Campaigns ─────────────────────────────────────────────────────────────
export interface GrowthCampaignDTO {
  id: string;
  orgId: string;
  name: string;
  purpose: GrowthCampaignPurpose;
  status: GrowthCampaignStatus;
  senderIdentityId: string;
  approvedBy: string | null;
  approvedAt: string | null;
  scheduledStartAt: string | null;
  quietHoursStart: number | null;
  quietHoursEnd: number | null;
  timezone: string;
  dailyLimit: number;
  maxFollowUps: number;
  notes: string | null;
  createdBy: string | null;
  createdAt: string;
  updatedAt: string;
}

export interface GrowthCampaignStepDTO {
  id: string;
  campaignId: string;
  stepNumber: number;
  delayDays: number;
  subject: string;
  bodyText: string;
  bodyHtml: string | null;
  createdAt: string;
}

export interface GrowthCampaignRecipientSummaryDTO {
  total: number;
  pending: number;
  sent: number;
  suppressed: number;
  blocked: number;
  replied: number;
}

export interface GrowthCampaignDetailDTO {
  campaign: GrowthCampaignDTO;
  steps: GrowthCampaignStepDTO[];
  sender: {
    id: string;
    displayName: string;
    email: string;
    verificationState: string;
    coldApproved: boolean;
  } | null;
  recipients: GrowthCampaignRecipientSummaryDTO;
  sentToday: number;
  dailyLimit: number;
  dailyLimitReached: boolean;
}

export interface GrowthCampaignRecipientRowDTO {
  id: string;
  status: GrowthRecipientStatus;
  currentStep: number;
  followUpsSent: number;
  lastSentAt: string | null;
  repliedAt: string | null;
  companyName: string;
  contactKind: string;
  contactValue: string;
}

export interface GrowthOutboundMessageDTO {
  id: string;
  campaignId: string;
  recipientId: string;
  stepId: string;
  toEmail: string;
  subject: string;
  purpose: GrowthCampaignPurpose;
  transportId: string;
  status: GrowthOutboundStatus;
  providerMessageId: string | null;
  /** Why a send was refused, e.g. "suppressed (EMAIL: OPT_OUT)". */
  blockedReason: string | null;
  error: string | null;
  sentAt: string | null;
  createdAt: string;
}

export interface GrowthCampaignRunDTO {
  campaignId: string;
  processed: number;
  sent: number;
  suppressed: number;
  blocked: number;
  skipped: number;
  failed: number;
  duplicates: number;
  outcomes: { recipientId: string; stepNumber: number; status: string; reason?: string }[];
  /** Present when the campaign could not run at all. */
  refusal?: { code: string; message: string };
}
