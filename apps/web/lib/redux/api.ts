import { createApi, fetchBaseQuery } from "@reduxjs/toolkit/query/react";
import { appendBranchToPath, getActiveBranchFromLocation } from "@/lib/branch-query";
import { createResilientFetch } from "@/lib/resilience";
import type {
  CopilotSuggestionDTO,
  HistoricalImportReport,
  PriceBookCategoryDTO,
  PriceBookItemDTO,
  PriceBookRateDTO,
  PriceObservationDTO,
  PriceRangeDTO,
  QuoteProposalDTO,
} from "@nnact/shared";
import type {
  ActivityDTO,
  ComebackAnalyticsDTO,
  ComebackCaseDetailDTO,
  ComebackCaseListItemDTO,
  ComebackSeverity,
  ComebackStatus,
  ComebackTechnicianMetricDTO,
  CustomerDTO,
  JobDTO,
  JobDraft,
  JobStatus,
  JobVoiceNoteDTO,
  UserDTO,
} from "@nnact/shared";
import type {
  AdvanceSettlementDTO,
  BillPaymentDTO,
  BillFrequency,
  BillStatus,
  BudgetDTO,
  BudgetLineDTO,
  CashAdvanceDTO,
  CostCenterDTO,
  ExpenseCategoryDTO,
  ExpenseDTO,
  FinanceDashboardDTO,
  FinanceReportRowDTO,
  JobCostingDTO,
  PettyCashFundDTO,
  PettyCashTransactionDTO,
  RecurringBillDTO,
  ReimbursementDTO,
  SupplierBillDTO,
  SupplierBillLineDTO,
} from "@nnact/shared";
import type {
  ChannelPublicationDTO,
  ChannelVariantDTO,
  ContentCategoryDTO,
  ContentItemDTO,
  ContentMediaDTO,
  ContentMediaFacetsDTO,
  ContentMediaQuery,
  MediaUseFor,
  ContentVersionDTO,
  PublicationAttemptDTO,
  PublishingConnectionDTO,
  PublishingChannel,
  AiAutomationSettingsDTO,
  AiProviderConfigDTO,
  AiProviderConfigWrite,
  AiProviderId,
  AiProviderStatus,
  AiRunDTO,
  AiRunState,
  AiSlot,
} from "@nnact/shared";
import type {
  Estimate,
  EstimateDetail,
  EstimateOption,
  EstimateOptionLineItem,
  Invoice as InvoiceDTO,
  InvoiceDetail,
  InvoiceLineItem,
  OrgSettingsDTO,
} from "@/lib/api";
import type {
  EquipmentModel,
  ModelProfile,
  ModelInsights,
  OrgRepairBrainHealth,
  RepairBrainSearchResults,
  TrendingKnowledge,
  SemanticSearchResult,
} from "@/lib/repair-brain-api";
import type {
  ComponentKind,
  EquipmentCategoryDTO,
  EquipmentCategoryTemplate,
  EquipmentComponentDTO,
  EquipmentConnectorDTO,
  EquipmentErrorCodeDTO,
  EquipmentSubsystemDTO,
  EquipmentSystemDTO,
  EquipmentTaxonomyDTO,
  EquipmentTerminalDTO,
  KnowledgeArticleDTO,
  KnowledgeEdgeDTO,
  KnowledgeTemplateSection,
  MeasurementPointDTO,
  OperatingSequenceDTO,
  ServiceModeDTO,
} from "@nnact/shared";
import type {
  GrowthCampaignPurpose,
  GrowthCampaignStatus,
  GrowthContactDetailDTO,
  GrowthDuplicateMatchDTO,
  GrowthOutboundStatus,
  GrowthProspectDTO,
  GrowthProspectLifecycle,
  GrowthProspectSource,
  GrowthRecipientStatus,
  GrowthSenderIdentityDTO,
  GrowthSuppressionDTO,
  GrowthKnowledgeFactDTO,
  GrowthIntelligenceOverviewDTO,
  GrowthCompetitorDTO,
  GrowthSectorDTO,
  GrowthAutopilotSettingsDTO,
  GrowthAutopilotDecisionDTO,
  GrowthInboxThreadDTO,
  GrowthInboxMessageDTO,
  GrowthOpportunityDTO,
  GrowthAnalyticsOverviewDTO,
} from "@nnact/shared";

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
import type { DiagnosticSessionListItem } from "@/lib/diagnostics-api";
import type { PortalLinkDTO, PortalLinkScope, DocumentHubEntryDTO } from "@/lib/api";

const API_URL = process.env.NEXT_PUBLIC_API_URL ?? "http://localhost:3003";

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

const rawBaseQuery = fetchBaseQuery({
  baseUrl: API_URL,
  credentials: "include",
  fetchFn: createResilientFetch(),
});

const branchAwareBaseQuery: typeof rawBaseQuery = async (args, api, extraOptions) => {
  const branch = getActiveBranchFromLocation();
  if (typeof args === "string") {
    return rawBaseQuery(appendBranchToPath(args, branch, API_URL), api, extraOptions);
  }
  return rawBaseQuery(
    { ...args, url: appendBranchToPath(args.url, branch, API_URL) },
    api,
    extraOptions,
  );
};

export const apiSlice = createApi({
  reducerPath: "api",
  baseQuery: branchAwareBaseQuery,
  keepUnusedDataFor: 300,
  refetchOnMountOrArgChange: 60,
  refetchOnFocus: false,
  tagTypes: [
    "Job",
    "JobLineItems",
    "Customer",
    "Activity",
    "Appointment",
    "Invoice",
    "Estimate",
    "Equipment",
    "PortalLink",
    "Org",
    "User",
    "Photo",
    "Document",
    "RepairBrain",
    "Newsletter",
    "Content",
    "Publication",
    "Connection",
    "Ai",
    "Finance",
    "Comeback",
    "GrowthProspect",
    "GrowthSender",
    "GrowthSuppression",
    "GrowthCampaign",
    "GrowthCampaignRecipient",
    "GrowthOutbound",
    "GrowthIntelligence",
    "GrowthPipeline",
    "GrowthAnalytics",
    "Invoice",
    "Estimate",
    "ServiceAgreement",
    "AgentDraft",
    "PriceBook",
    "QuoteProposal",
    "CopilotSuggestion",
  ],
  endpoints: (builder) => ({
    priceBookCategories: builder.query<PriceBookCategoryDTO[], void>({
      query: () => "/api/price-book/categories",
      providesTags: ["PriceBook"],
    }),
    addPriceBookCategory: builder.mutation<PriceBookCategoryDTO, { name: string; freshnessDays: number }>({
      query: (body) => ({ url: "/api/price-book/categories", method: "POST", body }),
      invalidatesTags: ["PriceBook"],
    }),
    priceBookItems: builder.query<Array<PriceBookItemDTO & { range: PriceRangeDTO | null }>, void>({
      query: () => "/api/price-book/items",
      providesTags: ["PriceBook"],
    }),
    addPriceBookItem: builder.mutation<PriceBookItemDTO, Record<string, unknown>>({
      query: (body) => ({ url: "/api/price-book/items", method: "POST", body }),
      invalidatesTags: ["PriceBook"],
    }),
    priceBookObservations: builder.query<PriceObservationDTO[], { itemId?: string; status?: "pending" | "confirmed" } | void>({
      query: (params) => ({ url: "/api/price-book/observations", params: params ?? undefined }),
      providesTags: ["PriceBook"],
    }),
    addPriceBookObservation: builder.mutation<PriceObservationDTO, Record<string, unknown>>({
      query: (body) => ({ url: "/api/price-book/observations", method: "POST", body }),
      invalidatesTags: ["PriceBook"],
    }),
    confirmPriceObservation: builder.mutation<PriceObservationDTO, string>({
      query: (id) => ({ url: `/api/price-book/observations/${id}/confirm`, method: "POST" }),
      invalidatesTags: ["PriceBook", "QuoteProposal"],
    }),
    priceBookRates: builder.query<PriceBookRateDTO[], void>({
      query: () => "/api/price-book/rates",
      providesTags: ["PriceBook"],
    }),
    addPriceBookRate: builder.mutation<PriceBookRateDTO, Record<string, unknown>>({
      query: (body) => ({ url: "/api/price-book/rates", method: "POST", body }),
      invalidatesTags: ["PriceBook", "QuoteProposal"],
    }),
    logJobPurchase: builder.mutation<{ observationIds: string[]; extracted: { lines: number; suggestions: string[] } | null }, FormData>({
      query: (body) => ({ url: `/api/price-book/jobs/${body.get("jobId") as string}/purchases`, method: "POST", body }),
      invalidatesTags: ["PriceBook", "QuoteProposal"],
    }),
    importHistoricalPrices: builder.mutation<HistoricalImportReport, { dryRun: boolean }>({
      query: (body) => ({ url: "/api/price-book/historical/import", method: "POST", body }),
      invalidatesTags: ["PriceBook"],
    }),
    quoteProposals: builder.query<QuoteProposalDTO[], void>({
      query: () => "/api/quotes/proposals",
      providesTags: ["QuoteProposal"],
    }),
    quoteProposal: builder.query<QuoteProposalDTO, string>({
      query: (id) => `/api/quotes/proposals/${id}`,
      providesTags: (_result, _error, id) => [{ type: "QuoteProposal", id }],
    }),
    approveQuoteProposal: builder.mutation<{ proposal: QuoteProposalDTO; estimate: unknown }, { id: string; lines: Array<{ lineId: string; quantity: number; unitPriceCents: number }> }>({
      query: ({ id, lines }) => ({ url: `/api/quotes/proposals/${id}/approve`, method: "POST", body: { lines } }),
      invalidatesTags: ["QuoteProposal", "Estimate", "Job"],
    }),
    rejectQuoteProposal: builder.mutation<QuoteProposalDTO, string>({
      query: (id) => ({ url: `/api/quotes/proposals/${id}/reject`, method: "POST" }),
      invalidatesTags: ["QuoteProposal"],
    }),
    copilotSuggestions: builder.query<{ suggestions: CopilotSuggestionDTO[] }, void>({
      query: () => "/api/copilot/suggestions",
      providesTags: (result) => [
        "CopilotSuggestion",
        ...(result?.suggestions ?? []).map(({ id }) => ({ type: "CopilotSuggestion" as const, id })),
      ],
    }),
    decideCopilotSuggestion: builder.mutation<
      CopilotSuggestionDTO,
      { id: string; state: "accepted" | "changed" | "ignored"; reason?: string }
    >({
      query: ({ id, state, reason }) => ({ url: `/api/copilot/suggestions/${id}/outcome`, method: "POST", body: { state, reason } }),
      invalidatesTags: ["CopilotSuggestion"],
    }),
    rejectCopilotSuggestion: builder.mutation<CopilotSuggestionDTO, { id: string; reason: string }>({
      query: ({ id, reason }) => ({ url: `/api/copilot/suggestions/${id}/reject`, method: "POST", body: { reason } }),
      invalidatesTags: ["CopilotSuggestion"],
    }),
    // ── Jobs ──
    jobs: builder.query<JobDTO[], void>({
      query: () => "/api/jobs",
      providesTags: (result) => Array.isArray(result) ? ["Job", ...result.map(({ id }) => ({ type: "Job" as const, id }))] : ["Job"],
    }),
    job: builder.query<JobDTO, string>({
      query: (id) => `/api/jobs/${id}`,
      providesTags: (_result, _error, id) => [{ type: "Job", id }],
    }),
    patchJob: builder.mutation<JobDTO, { id: string; data: Record<string, unknown> }>({
      query: ({ id, data }) => ({ url: `/api/jobs/${id}`, method: "PATCH", body: data }),
      invalidatesTags: (_result, _error, arg) => [{ type: "Job", id: arg.id }],
    }),
    createJob: builder.mutation<JobDTO, { customerId: string; title: string; description?: string }>({
      query: (body) => ({ url: "/api/jobs", method: "POST", body: { ...body, status: "lead" } }),
      invalidatesTags: ["Job"],
    }),
    draftJobs: builder.query<DraftJobDTO[], void>({
      query: () => "/api/agent/draft-jobs",
      providesTags: (result) => ["AgentDraft", ...(result ?? []).map(({ id }) => ({ type: "AgentDraft" as const, id }))],
    }),
    draftJob: builder.query<DraftJobDTO & { messages: Record<string, unknown>[] }, string>({
      query: (id) => `/api/agent/draft-jobs/${id}`,
      providesTags: (_result, _error, id) => [{ type: "AgentDraft", id }],
    }),
    approveDraftJob: builder.mutation<JobDTO, { id: string; data?: Record<string, unknown> }>({
      query: ({ id, data }) => ({ url: `/api/agent/draft-jobs/${id}/approve`, method: "POST", body: data ?? {} }),
      invalidatesTags: (_result, _error, arg) => ["Job", "AgentDraft", { type: "AgentDraft", id: arg.id }],
    }),
    rejectDraftJob: builder.mutation<JobDTO, { id: string; reason: string }>({
      query: ({ id, reason }) => ({ url: `/api/agent/draft-jobs/${id}/reject`, method: "POST", body: { reason } }),
      invalidatesTags: (_result, _error, arg) => ["Job", "AgentDraft", { type: "AgentDraft", id: arg.id }],
    }),
    importJobs: builder.mutation<
      { created: JobDTO[]; skipped: Array<{ index: number; reason: string }> },
      {
        jobs: Array<{
          customerId?: string;
          customer?: { name: string; phone?: string; email?: string };
          title: string;
          description?: string;
          date?: string;
          status?: JobStatus;
          total?: number;
        }>;
      }
    >({
      query: (body) => ({ url: "/api/jobs/import", method: "POST", body }),
      invalidatesTags: ["Job", "Customer", "Activity"],
    }),
    jobLineItems: builder.query<LineItemDTO[], string>({
      query: (jobId) => `/api/jobs/${jobId}/line-items`,
      providesTags: (_result, _error, jobId) => [{ type: "JobLineItems", id: jobId }],
    }),
    addJobLineItem: builder.mutation<
      { lineItem: LineItemDTO; jobTotal: number; jobCostCents: number; jobMarginCents: number },
      { jobId: string; body: { description: string; quantity: number; unitPrice: number; unitCost?: number } }
    >({
      query: ({ jobId, body }) => ({ url: `/api/jobs/${jobId}/line-items`, method: "POST", body }),
      invalidatesTags: (_result, _error, arg) => [
        { type: "JobLineItems", id: arg.jobId },
        { type: "Job", id: arg.jobId },
      ],
    }),
    updateJobLineItem: builder.mutation<
      { lineItem: LineItemDTO; jobTotal: number; jobCostCents: number; jobMarginCents: number },
      { id: string; body: { description: string; quantity: number; unitPrice: number; unitCost?: number } }
    >({
      query: ({ id, body }) => ({ url: `/api/line-items/${id}`, method: "PATCH", body }),
      invalidatesTags: (result, _error, _arg) => {
        const jobId = result?.lineItem.jobId;
        return jobId
          ? [{ type: "JobLineItems", id: jobId }, { type: "Job", id: jobId }]
          : [];
      },
    }),
    deleteJobLineItem: builder.mutation<
      { ok: boolean; jobTotal: number; jobCostCents: number; jobMarginCents: number },
      { id: string; jobId: string }
    >({
      query: ({ id }) => ({ url: `/api/line-items/${id}`, method: "DELETE" }),
      invalidatesTags: (_result, _error, arg) => [
        { type: "JobLineItems", id: arg.jobId },
        { type: "Job", id: arg.jobId },
      ],
    }),
    jobPhotos: builder.query<PhotoRecordDTO[], string>({
      query: (jobId) => `/api/photos/job/${jobId}`,
    }),
    jobVoiceNotes: builder.query<JobVoiceNoteDTO[], string>({
      query: (jobId) => `/api/jobs/${jobId}/voice-notes`,
      providesTags: (_result, _error, jobId) => [{ type: "Job", id: jobId }],
    }),
    markJobVoiceNotesDelivered: builder.mutation<{ ok: boolean }, { jobId: string }>({
      query: ({ jobId }) => ({
        url: `/api/jobs/${jobId}/voice-notes/mark-delivered`,
        method: "POST",
      }),
      invalidatesTags: (_result, _error, arg) => [{ type: "Job", id: arg.jobId }],
    }),
    markVoiceNoteRead: builder.mutation<{ ok: boolean }, { noteId: string; jobId: string }>({
      query: ({ noteId }) => ({
        url: `/api/voice-notes/${noteId}/read`,
        method: "POST",
      }),
      invalidatesTags: (_result, _error, arg) => [{ type: "Job", id: arg.jobId }],
    }),
    uploadJobPhoto: builder.mutation<PhotoRecordDTO, { jobId: string; file: File }>({
      query: ({ jobId, file }) => {
        const body = new FormData();
        body.append("file", file);
        return { url: `/api/photos/upload/${jobId}`, method: "POST", body };
      },
      invalidatesTags: (_result, _error, arg) => [{ type: "Job", id: arg.jobId }],
    }),

    // ── Customers ──
    customers: builder.query<CustomerDTO[], void>({
      query: () => "/api/customers",
      providesTags: (result) => Array.isArray(result) ? ["Customer", ...result.map(({ id }) => ({ type: "Customer" as const, id }))] : ["Customer"],
    }),
    customer: builder.query<CustomerDTO, string>({
      query: (id) => `/api/customers/${id}`,
      providesTags: (_result, _error, id) => [{ type: "Customer", id }],
    }),
    createCustomer: builder.mutation<
      CustomerDTO,
      { name: string; email?: string; phone?: string; notes?: string }
    >({
      query: (body) => ({ url: "/api/customers", method: "POST", body }),
      invalidatesTags: ["Customer"],
    }),
    importCustomers: builder.mutation<
      { created: CustomerDTO[]; skipped: Array<{ index: number; reason: string }> },
      { customers: Array<{ name: string; email?: string; phone?: string; notes?: string }> }
    >({
      query: (body) => ({ url: "/api/customers/import", method: "POST", body }),
      invalidatesTags: ["Customer", "Activity"],
    }),
    patchCustomer: builder.mutation<
      CustomerDTO,
      { id: string; body: { name?: string; email?: string | null; phone?: string | null; notes?: string | null } }
    >({
      query: ({ id, body }) => ({ url: `/api/customers/${id}`, method: "PATCH", body }),
      invalidatesTags: (_result, _error, arg) => [{ type: "Customer", id: arg.id }],
    }),

    // ── Activity feed ──
    activities: builder.query<ActivityDTO[], { customerId?: string; jobId?: string } | void>({
      query: (params) => {
        const qs = new URLSearchParams();
        if (params?.customerId) qs.set("customerId", params.customerId);
        if (params?.jobId) qs.set("jobId", params.jobId);
        const suffix = qs.toString();
        return `/api/activities${suffix ? `?${suffix}` : ""}`;
      },
      providesTags: ["Activity"],
    }),

    // ── Appointments / dispatch ──
    appointments: builder.query<AppointmentDTO[], void>({
      query: () => "/api/appointments",
      providesTags: ["Appointment"],
    }),
    assignAppointment: builder.mutation<AppointmentDTO, { id: string; technicianId: string | null }>({
      query: ({ id, technicianId }) => ({
        url: `/api/appointments/${id}`,
        method: "PATCH",
        body: { technicianId },
      }),
      invalidatesTags: ["Appointment"],
    }),
    createAppointment: builder.mutation<
      AppointmentDTO,
      { jobId: string; technicianId?: string; startsAt: string; endsAt: string }
    >({
      query: (body) => ({ url: "/api/appointments", method: "POST", body }),
      invalidatesTags: ["Appointment", "Job"],
    }),

    // ── Invoices ──
    invoices: builder.query<InvoiceDTO[], void>({
      query: () => "/api/invoices",
      providesTags: (result) => Array.isArray(result) ? ["Invoice", ...result.map(({ id }) => ({ type: "Invoice" as const, id }))] : ["Invoice"],
    }),
    invoice: builder.query<InvoiceDetail, string>({
      query: (id) => `/api/invoices/${id}`,
      providesTags: (_result, _error, id) => [{ type: "Invoice", id }],
    }),
    createInvoice: builder.mutation<InvoiceDTO, { jobId: string; dueAt?: string; discountId?: string }>({
      query: (body) => ({ url: "/api/invoices", method: "POST", body }),
      invalidatesTags: ["Invoice", "Job"],
    }),
    updateInvoiceStatus: builder.mutation<{ ok: boolean; status: string }, { id: string; status: "sent" | "void" }>({
      query: ({ id, status }) => ({ url: `/api/invoices/${id}`, method: "PATCH", body: { status } }),
      invalidatesTags: (_result, _error, arg) => [{ type: "Invoice", id: arg.id }],
    }),
    addInvoiceLine: builder.mutation<
      { lineItem: InvoiceLineItem; total: number },
      { id: string; body: { description: string; quantity: number; unitPrice: number; unitCost?: number } }
    >({
      query: ({ id, body }) => ({ url: `/api/invoices/${id}/lines`, method: "POST", body }),
      invalidatesTags: (_result, _error, arg) => [{ type: "Invoice", id: arg.id }],
    }),
    updateInvoiceLine: builder.mutation<
      { lineItem: InvoiceLineItem; total: number },
      { id: string; lineId: string; body: Partial<{ description: string; quantity: number; unitPrice: number; unitCost: number }> }
    >({
      query: ({ id, lineId, body }) => ({ url: `/api/invoices/${id}/lines/${lineId}`, method: "PATCH", body }),
      invalidatesTags: (_result, _error, arg) => [{ type: "Invoice", id: arg.id }],
    }),
    deleteInvoiceLine: builder.mutation<{ ok: boolean; total: number }, { id: string; lineId: string }>({
      query: ({ id, lineId }) => ({ url: `/api/invoices/${id}/lines/${lineId}`, method: "DELETE" }),
      invalidatesTags: (_result, _error, arg) => [{ type: "Invoice", id: arg.id }],
    }),
    recordPayment: builder.mutation<
      { status: string; remaining: number; overpaid: number },
      { id: string; amount: number; method?: string }
    >({
      query: ({ id, ...body }) => ({ url: `/api/invoices/${id}/pay`, method: "POST", body }),
      invalidatesTags: (_result, _error, arg) => [{ type: "Invoice", id: arg.id }],
    }),

    // ── Estimates ──
    estimates: builder.query<Estimate[], void>({
      query: () => "/api/estimates",
      providesTags: (result) => Array.isArray(result) ? ["Estimate", ...result.map(({ id }) => ({ type: "Estimate" as const, id }))] : ["Estimate"],
    }),
    estimate: builder.query<EstimateDetail, string>({
      query: (id) => `/api/estimates/${id}`,
      providesTags: (_result, _error, id) => [{ type: "Estimate", id }],
    }),
    createEstimate: builder.mutation<EstimateDetail, { jobId: string }>({
      query: (body) => ({ url: "/api/estimates", method: "POST", body }),
      invalidatesTags: ["Estimate", "Job"],
    }),
    patchEstimateDetails: builder.mutation<
      Estimate,
      { id: string; body: Partial<{ scope: string | null; internalNotes: string | null; recommendations: string | null; exclusions: string | null }> }
    >({
      query: ({ id, body }) => ({ url: `/api/estimates/${id}`, method: "PATCH", body }),
      invalidatesTags: (_result, _error, arg) => [{ type: "Estimate", id: arg.id }],
    }),
    addEstimateOption: builder.mutation<
      EstimateOption,
      { estimateId: string; body: { label: string; discountId?: string | null; cloneLinesFrom?: string } }
    >({
      query: ({ estimateId, body }) => ({ url: `/api/estimates/${estimateId}/options`, method: "POST", body }),
      invalidatesTags: (_result, _error, arg) => [{ type: "Estimate", id: arg.estimateId }],
    }),
    createEstimateInvoice: builder.mutation<
      { id: string; number: string },
      { id: string }
    >({
      query: ({ id }) => ({ url: `/api/estimates/${id}/invoice`, method: "POST" }),
      invalidatesTags: (_result, _error, arg) => [{ type: "Estimate", id: arg.id }, { type: "Invoice" }],
    }),
    renameEstimateOption: builder.mutation<EstimateOption, { estimateId: string; optionId: string; label: string }>({
      query: ({ estimateId, optionId, label }) => ({
        url: `/api/estimates/${estimateId}/options/${optionId}`,
        method: "PATCH",
        body: { label },
      }),
      invalidatesTags: (_result, _error, arg) => [{ type: "Estimate", id: arg.estimateId }],
    }),
    setEstimateOptionDiscount: builder.mutation<
      EstimateOption,
      { estimateId: string; optionId: string; discountId: string | null }
    >({
      query: ({ estimateId, optionId, discountId }) => ({
        url: `/api/estimates/${estimateId}/options/${optionId}`,
        method: "PATCH",
        body: { discountId },
      }),
      invalidatesTags: (_result, _error, arg) => [{ type: "Estimate", id: arg.estimateId }],
    }),
    addEstimateOptionLine: builder.mutation<
      { lineItem: EstimateOptionLineItem; total: number },
      { estimateId: string; optionId: string; body: { description: string; quantity: number; unitPrice: number; unitCost?: number; unit?: string | null } }
    >({
      query: ({ estimateId, optionId, body }) => ({
        url: `/api/estimates/${estimateId}/options/${optionId}/lines`,
        method: "POST",
        body,
      }),
      invalidatesTags: (_result, _error, arg) => [{ type: "Estimate", id: arg.estimateId }],
    }),
    patchEstimateOptionLine: builder.mutation<
      { lineItem: EstimateOptionLineItem; total: number },
      { estimateId: string; optionId: string; lineId: string; body: Partial<{ description: string; quantity: number; unitPrice: number; unitCost: number; unit: string | null }> }
    >({
      query: ({ estimateId, optionId, lineId, body }) => ({
        url: `/api/estimates/${estimateId}/options/${optionId}/lines/${lineId}`,
        method: "PATCH",
        body,
      }),
      invalidatesTags: (_result, _error, arg) => [{ type: "Estimate", id: arg.estimateId }],
    }),
    deleteEstimateOptionLine: builder.mutation<
      { ok: boolean; total: number },
      { estimateId: string; optionId: string; lineId: string }
    >({
      query: ({ estimateId, optionId, lineId }) => ({
        url: `/api/estimates/${estimateId}/options/${optionId}/lines/${lineId}`,
        method: "DELETE",
      }),
      invalidatesTags: (_result, _error, arg) => [{ type: "Estimate", id: arg.estimateId }],
    }),
    markEstimateSent: builder.mutation<Estimate, string>({
      query: (id) => ({ url: `/api/estimates/${id}/send`, method: "POST" }),
      invalidatesTags: (_result, _error, id) => [{ type: "Estimate", id }],
    }),
    approveEstimateOption: builder.mutation<Estimate, { id: string; body: { optionId: string; signatureName?: string } }>({
      query: ({ id, body }) => ({ url: `/api/estimates/${id}/approve`, method: "POST", body }),
      invalidatesTags: (_result, _error, arg) => [{ type: "Estimate", id: arg.id }],
    }),
    declineEstimate: builder.mutation<Estimate, string>({
      query: (id) => ({ url: `/api/estimates/${id}/decline`, method: "POST" }),
      invalidatesTags: (_result, _error, id) => [{ type: "Estimate", id }],
    }),
    copyApprovedEstimateToJob: builder.mutation<{ ok: boolean; total: number; alreadyCopied: boolean }, string>({
      query: (id) => ({ url: `/api/estimates/${id}/copy-approved-to-job`, method: "POST" }),
      invalidatesTags: (_result, _error, id) => [{ type: "Estimate", id }, { type: "Job" }],
    }),
    acceptEstimate: builder.mutation<Estimate & { jobStatus: string }, { id: string; body?: { customerName?: string } }>({
      query: ({ id, body }) => ({ url: `/api/estimates/${id}/accept`, method: "POST", body: body ?? {} }),
      invalidatesTags: (_result, _error, arg) => [{ type: "Estimate", id: arg.id }, { type: "Job" }],
    }),

    // ── Equipment ──
    equipment: builder.query<EquipmentDTO[], { customerId?: string } | void>({
      query: (params) => {
        const qs = new URLSearchParams();
        if (params?.customerId) qs.set("customerId", params.customerId);
        const suffix = qs.toString();
        return `/api/equipment${suffix ? `?${suffix}` : ""}`;
      },
      providesTags: ["Equipment"],
    }),
    createEquipment: builder.mutation<EquipmentDTO, Record<string, unknown>>({
      query: (body) => ({ url: "/api/equipment", method: "POST", body }),
      invalidatesTags: ["Equipment"],
    }),
    patchEquipment: builder.mutation<EquipmentDTO, { id: string; body: Record<string, unknown> }>({
      query: ({ id, body }) => ({ url: `/api/equipment/${id}`, method: "PATCH", body }),
      invalidatesTags: (_result, _error, arg) => [{ type: "Equipment", id: arg.id }],
    }),
    deleteEquipment: builder.mutation<void, string>({
      query: (id) => ({ url: `/api/equipment/${id}`, method: "DELETE" }),
      invalidatesTags: ["Equipment"],
    }),

    // ── Org / users ──
    org: builder.query<OrgSettingsDTO, void>({
      query: () => "/api/org/me",
      providesTags: ["Org"],
    }),
    patchOrg: builder.mutation<OrgSettingsDTO, Partial<OrgSettingsDTO>>({
      query: (body) => ({ url: "/api/org/me", method: "PATCH", body }),
      invalidatesTags: ["Org"],
    }),
    users: builder.query<UserDTO[], void>({
      query: () => "/api/users",
      providesTags: ["User"],
    }),

    // ── Global search ──
    globalSearch: builder.query<CoreSearchResults, string>({
      query: (q) => `/api/search?q=${encodeURIComponent(q)}`,
    }),

    // ── Customer portal links ──
    portalLinks: builder.query<PortalLinkDTO[], { customerId: string }>({
      query: ({ customerId }) => `/api/portal/links?customerId=${customerId}`,
      providesTags: ["PortalLink"],
    }),
    createPortalLink: builder.mutation<
      { link: PortalLinkDTO; token: string; ttlDays: number },
      { customerId: string; scopes: PortalLinkScope[]; expiresInDays?: number | null }
    >({
      query: (body) => ({ url: "/api/portal/links", method: "POST", body }),
      invalidatesTags: ["PortalLink"],
    }),
    revokePortalLink: builder.mutation<{ ok: boolean }, string>({
      query: (id) => ({ url: `/api/portal/links/${id}/revoke`, method: "POST" }),
      invalidatesTags: ["PortalLink"],
    }),
    sendPortalLink: builder.mutation<{ ok: boolean; to: string; messageId: string; sentAt: string }, string>({
      query: (id) => ({ url: `/api/portal/links/${id}/send`, method: "POST" }),
      invalidatesTags: ["PortalLink"],
    }),

    // ── Diagnostic sessions (job detail) ──
    diagnosticSessions: builder.query<
      DiagnosticSessionListItem[],
      { jobId?: string; equipmentId?: string; status?: string }
    >({
      query: (params) => {
        const qs = new URLSearchParams();
        if (params?.jobId) qs.set("jobId", params.jobId);
        if (params?.equipmentId) qs.set("equipmentId", params.equipmentId);
        if (params?.status) qs.set("status", params.status);
        const suffix = qs.toString();
        return `/api/diagnostics/sessions${suffix ? `?${suffix}` : ""}`;
      },
    }),

    // ── Repair Brain ──
    repairBrainSearch: builder.query<RepairBrainSearchResults, string>({
      query: (q) => `/api/repair-brain/search?q=${encodeURIComponent(q)}`,
    }),
    repairBrainModels: builder.query<EquipmentModel[], void>({
      query: () => "/api/repair-brain/models",
      providesTags: ["RepairBrain"],
    }),
    repairBrainModelProfile: builder.query<ModelProfile, string>({
      query: (id) => `/api/repair-brain/models/${id}/profile`,
      providesTags: ["RepairBrain"],
    }),
    repairBrainProposals: builder.query<Record<string, unknown>[], string | undefined>({
      query: (status) => `/api/repair-brain/proposals${status ? `?status=${status}` : ""}`,
      providesTags: ["Activity"],
    }),
    createProposal: builder.mutation<Record<string, unknown>, { proposalType: string; title: string; payload: Record<string, unknown> }>({
      query: (body) => ({ url: "/api/repair-brain/proposals", method: "POST", body }),
      invalidatesTags: ["Activity"],
    }),
    verifyProposal: builder.mutation<Record<string, unknown>, string>({
      query: (id) => ({ url: `/api/repair-brain/proposals/${id}/verify`, method: "POST" }),
      invalidatesTags: ["Activity"],
    }),
    repairBrainModelInsights: builder.query<ModelInsights, string>({
      query: (id) => `/api/repair-brain/models/${id}/insights`,
      providesTags: ["RepairBrain"],
    }),
    repairBrainOrgHealth: builder.query<OrgRepairBrainHealth, void>({
      query: () => "/api/repair-brain/insights/overview",
      providesTags: ["RepairBrain"],
    }),
    rateKnownFault: builder.mutation<Record<string, unknown>, string>({
      query: (id) => ({ url: `/api/repair-brain/faults/${id}/rate`, method: "POST" }),
      invalidatesTags: ["RepairBrain"],
    }),
    rateRepairProcedure: builder.mutation<Record<string, unknown>, string>({
      query: (id) => ({ url: `/api/repair-brain/procedures/${id}/rate`, method: "POST" }),
      invalidatesTags: ["RepairBrain"],
    }),
    rateModelPart: builder.mutation<Record<string, unknown>, string>({
      query: (id) => ({ url: `/api/repair-brain/parts/${id}/rate`, method: "POST" }),
      invalidatesTags: ["RepairBrain"],
    }),
    patchKnownFault: builder.mutation<Record<string, unknown>, { id: string; body: Record<string, unknown> }>({
      query: ({ id, body }) => ({ url: `/api/repair-brain/faults/${id}`, method: "PATCH", body }),
      invalidatesTags: ["RepairBrain"],
    }),
    patchRepairProcedure: builder.mutation<Record<string, unknown>, { id: string; body: Record<string, unknown> }>({
      query: ({ id, body }) => ({ url: `/api/repair-brain/procedures/${id}`, method: "PATCH", body }),
      invalidatesTags: ["RepairBrain"],
    }),
    patchModelPart: builder.mutation<Record<string, unknown>, { id: string; body: Record<string, unknown> }>({
      query: ({ id, body }) => ({ url: `/api/repair-brain/parts/${id}`, method: "PATCH", body }),
      invalidatesTags: ["RepairBrain"],
    }),
    patchTestPoint: builder.mutation<Record<string, unknown>, { id: string; body: Record<string, unknown> }>({
      query: ({ id, body }) => ({ url: `/api/repair-brain/test-points/${id}`, method: "PATCH", body }),
      invalidatesTags: ["RepairBrain"],
    }),
    importRepairBrain: builder.mutation<
      { counts: { models: number; faults: number; parts: number } },
      { models?: Record<string, unknown>[]; faults?: Record<string, unknown>[]; parts?: Record<string, unknown>[] }
    >({
      query: (body) => ({ url: "/api/repair-brain/import", method: "POST", body }),
      invalidatesTags: ["RepairBrain"],
    }),
    repairBrainTrending: builder.query<TrendingKnowledge, void>({
      query: () => "/api/repair-brain/trending",
      providesTags: ["RepairBrain"],
    }),
    repairBrainSemanticSearch: builder.query<SemanticSearchResult, string>({
      query: (q) => `/api/repair-brain/semantic-search?q=${encodeURIComponent(q)}&limit=8`,
      providesTags: ["RepairBrain"],
    }),
    repairBrainSuggestions: builder.query<string[], { q: string; kind?: string }>({
      query: ({ q, kind }) => `/api/repair-brain/autocomplete?q=${encodeURIComponent(q)}${kind ? `&kind=${kind}` : ""}`,
      providesTags: ["RepairBrain"],
    }),
    createKnownFault: builder.mutation<{ fault: Record<string, unknown>; similarExisting: unknown[] }, Record<string, unknown>>({
      query: (body) => ({ url: "/api/repair-brain/faults", method: "POST", body }),
      invalidatesTags: ["RepairBrain"],
    }),
    createRepairProcedure: builder.mutation<Record<string, unknown>, Record<string, unknown>>({
      query: (body) => ({ url: "/api/repair-brain/procedures", method: "POST", body }),
      invalidatesTags: ["RepairBrain"],
    }),
    createModelPart: builder.mutation<Record<string, unknown>, Record<string, unknown>>({
      query: (body) => ({ url: "/api/repair-brain/parts", method: "POST", body }),
      invalidatesTags: ["RepairBrain"],
    }),
    createTestPoint: builder.mutation<Record<string, unknown>, Record<string, unknown>>({
      query: (body) => ({ url: "/api/repair-brain/test-points", method: "POST", body }),
      invalidatesTags: ["RepairBrain"],
    }),
    patchRepairBrainModel: builder.mutation<Record<string, unknown>, { id: string; body: Record<string, unknown> }>({
      query: ({ id, body }) => ({ url: `/api/repair-brain/models/${id}`, method: "PATCH", body }),
      invalidatesTags: ["RepairBrain"],
    }),
    createRepairBrainModel: builder.mutation<{ model: Record<string, unknown>; created: boolean }, Record<string, unknown>>({
      query: (body) => ({ url: "/api/repair-brain/models", method: "POST", body }),
      invalidatesTags: ["RepairBrain"],
    }),
    repairBrainKnowledgeGaps: builder.query<
      Array<{ faultId: string; title: string; faultCode?: string | null; missing: string[] }>,
      string
    >({
      query: (id) => `/api/repair-brain/models/${id}/profile`,
      transformResponse: (profile: ModelProfile) => {
        const procedures = profile.repairProcedures ?? [];
        const testPoints = profile.testPoints ?? [];
        return (profile.faults ?? [])
          .map((fault) => {
            const missing: string[] = [];
            if (procedures.length === 0) missing.push("Repair procedure");
            if (testPoints.length === 0) missing.push("Test points");
            return { faultId: fault.id, title: fault.title, faultCode: fault.faultCode, missing };
          })
          .filter((row) => row.missing.length > 0);
      },
      providesTags: ["RepairBrain"],
    }),

    // ── Model Workspace / Knowledge Composer ──
    workspaceCategories: builder.query<EquipmentCategoryDTO[], void>({
      query: () => "/api/repair-brain/categories",
      transformResponse: (res: { categories: EquipmentCategoryDTO[] }) => res.categories,
      providesTags: ["RepairBrain"],
    }),
    workspaceCategory: builder.query<EquipmentCategoryDTO & { sections: unknown[] }, string>({
      query: (id) => `/api/repair-brain/categories/${id}`,
      providesTags: ["RepairBrain"],
    }),
    workspaceTaxonomy: builder.query<EquipmentTaxonomyDTO, string>({
      query: (categoryId) => `/api/repair-brain/taxonomy/${categoryId}`,
      providesTags: ["RepairBrain"],
    }),
    workspaceSystems: builder.query<EquipmentSystemDTO[], string | undefined>({
      query: (categoryId) => `/api/repair-brain/systems${categoryId ? `?categoryId=${categoryId}` : ""}`,
      transformResponse: (res: { systems: EquipmentSystemDTO[] }) => res.systems,
      providesTags: ["RepairBrain"],
    }),
    workspaceSubsystems: builder.query<EquipmentSubsystemDTO[], string | undefined>({
      query: (systemId) => `/api/repair-brain/subsystems${systemId ? `?systemId=${systemId}` : ""}`,
      transformResponse: (res: { subsystems: EquipmentSubsystemDTO[] }) => res.subsystems,
      providesTags: ["RepairBrain"],
    }),
    workspaceComponents: builder.query<EquipmentComponentDTO[], string | undefined>({
      query: (subsystemId) => `/api/repair-brain/components${subsystemId ? `?subsystemId=${subsystemId}` : ""}`,
      transformResponse: (res: { components: EquipmentComponentDTO[] }) => res.components,
      providesTags: ["RepairBrain"],
    }),
    workspaceErrorCodes: builder.query<EquipmentErrorCodeDTO[], { equipmentModelId?: string; categoryId?: string }>({
      query: (params) => {
        const qs = new URLSearchParams();
        if (params?.equipmentModelId) qs.set("equipmentModelId", params.equipmentModelId);
        if (params?.categoryId) qs.set("categoryId", params.categoryId);
        const suffix = qs.toString();
        return `/api/repair-brain/errors${suffix ? `?${suffix}` : ""}`;
      },
      transformResponse: (res: { errorCodes: EquipmentErrorCodeDTO[] }) => res.errorCodes,
      providesTags: ["RepairBrain"],
    }),
    workspaceSequences: builder.query<OperatingSequenceDTO[], { equipmentModelId?: string; categoryId?: string }>({
      query: (params) => {
        const qs = new URLSearchParams();
        if (params?.equipmentModelId) qs.set("equipmentModelId", params.equipmentModelId);
        if (params?.categoryId) qs.set("categoryId", params.categoryId);
        const suffix = qs.toString();
        return `/api/repair-brain/sequences${suffix ? `?${suffix}` : ""}`;
      },
      transformResponse: (res: { sequences: OperatingSequenceDTO[] }) => res.sequences,
      providesTags: ["RepairBrain"],
    }),
    workspaceServiceModes: builder.query<ServiceModeDTO[], { equipmentModelId?: string; categoryId?: string }>({
      query: (params) => {
        const qs = new URLSearchParams();
        if (params?.equipmentModelId) qs.set("equipmentModelId", params.equipmentModelId);
        if (params?.categoryId) qs.set("categoryId", params.categoryId);
        const suffix = qs.toString();
        return `/api/repair-brain/service-modes${suffix ? `?${suffix}` : ""}`;
      },
      transformResponse: (res: { serviceModes: ServiceModeDTO[] }) => res.serviceModes,
      providesTags: ["RepairBrain"],
    }),
    workspaceArticles: builder.query<KnowledgeArticleDTO[], { equipmentModelId?: string; categoryId?: string }>({
      query: (params) => {
        const qs = new URLSearchParams();
        if (params?.equipmentModelId) qs.set("equipmentModelId", params.equipmentModelId);
        if (params?.categoryId) qs.set("categoryId", params.categoryId);
        const suffix = qs.toString();
        return `/api/repair-brain/articles${suffix ? `?${suffix}` : ""}`;
      },
      transformResponse: (res: { articles: KnowledgeArticleDTO[] }) => res.articles,
      providesTags: ["RepairBrain"],
    }),
    workspaceEdges: builder.query<KnowledgeEdgeDTO[], { equipmentModelId?: string; categoryId?: string }>({
      query: (params) => {
        const qs = new URLSearchParams();
        if (params?.equipmentModelId) qs.set("equipmentModelId", params.equipmentModelId);
        if (params?.categoryId) qs.set("categoryId", params.categoryId);
        const suffix = qs.toString();
        return `/api/repair-brain/edges${suffix ? `?${suffix}` : ""}`;
      },
      transformResponse: (res: { edges: KnowledgeEdgeDTO[] }) => res.edges,
      providesTags: ["RepairBrain"],
    }),
    createWorkspaceCategory: builder.mutation<EquipmentCategoryDTO, { name: string; description?: string }>({
      query: (body) => ({ url: "/api/repair-brain/categories", method: "POST", body }),
      invalidatesTags: ["RepairBrain"],
    }),
    updateWorkspaceCategory: builder.mutation<
      EquipmentCategoryDTO,
      { id: string; body: Partial<{ name: string; description?: string | null }> }
    >({
      query: ({ id, body }) => ({ url: `/api/repair-brain/categories/${id}`, method: "PATCH", body }),
      invalidatesTags: ["RepairBrain"],
    }),
    deleteWorkspaceCategory: builder.mutation<{ ok: boolean }, string>({
      query: (id) => ({ url: `/api/repair-brain/categories/${id}`, method: "DELETE" }),
      invalidatesTags: ["RepairBrain"],
    }),
    putTemplateSections: builder.mutation<
      EquipmentCategoryDTO,
      { id: string; sections: Array<{ sectionKey: string; label: string; group?: string | null; kind?: string; ordinal: number }> }
    >({
      query: ({ id, sections }) => ({
        url: `/api/repair-brain/categories/${id}/template/sections`,
        method: "PUT",
        body: sections,
      }),
      invalidatesTags: ["RepairBrain"],
    }),
    createWorkspaceSystem: builder.mutation<EquipmentSystemDTO, { categoryId: string; body: Record<string, unknown> }>({
      query: ({ categoryId, body }) => ({
        url: `/api/repair-brain/systems?categoryId=${categoryId}`,
        method: "POST",
        body,
      }),
      invalidatesTags: ["RepairBrain"],
    }),
    updateWorkspaceSystem: builder.mutation<EquipmentSystemDTO, { id: string; body: Record<string, unknown> }>({
      query: ({ id, body }) => ({ url: `/api/repair-brain/systems/${id}`, method: "PATCH", body }),
      invalidatesTags: ["RepairBrain"],
    }),
    deleteWorkspaceSystem: builder.mutation<{ ok: boolean }, string>({
      query: (id) => ({ url: `/api/repair-brain/systems/${id}`, method: "DELETE" }),
      invalidatesTags: ["RepairBrain"],
    }),
    createWorkspaceSubsystem: builder.mutation<EquipmentSubsystemDTO, { systemId: string; body: Record<string, unknown> }>({
      query: ({ systemId, body }) => ({
        url: `/api/repair-brain/subsystems?systemId=${systemId}`,
        method: "POST",
        body,
      }),
      invalidatesTags: ["RepairBrain"],
    }),
    updateWorkspaceSubsystem: builder.mutation<EquipmentSubsystemDTO, { id: string; body: Record<string, unknown> }>({
      query: ({ id, body }) => ({ url: `/api/repair-brain/subsystems/${id}`, method: "PATCH", body }),
      invalidatesTags: ["RepairBrain"],
    }),
    deleteWorkspaceSubsystem: builder.mutation<{ ok: boolean }, string>({
      query: (id) => ({ url: `/api/repair-brain/subsystems/${id}`, method: "DELETE" }),
      invalidatesTags: ["RepairBrain"],
    }),
    createWorkspaceComponent: builder.mutation<EquipmentComponentDTO, { subsystemId: string; body: Record<string, unknown> }>({
      query: ({ subsystemId, body }) => ({
        url: `/api/repair-brain/components?subsystemId=${subsystemId}`,
        method: "POST",
        body,
      }),
      invalidatesTags: ["RepairBrain"],
    }),
    updateWorkspaceComponent: builder.mutation<EquipmentComponentDTO, { id: string; body: Record<string, unknown> }>({
      query: ({ id, body }) => ({ url: `/api/repair-brain/components/${id}`, method: "PATCH", body }),
      invalidatesTags: ["RepairBrain"],
    }),
    deleteWorkspaceComponent: builder.mutation<{ ok: boolean }, string>({
      query: (id) => ({ url: `/api/repair-brain/components/${id}`, method: "DELETE" }),
      invalidatesTags: ["RepairBrain"],
    }),
    createWorkspaceConnector: builder.mutation<EquipmentConnectorDTO, { componentId: string; body: Record<string, unknown> }>({
      query: ({ componentId, body }) => ({
        url: `/api/repair-brain/connectors?componentId=${componentId}`,
        method: "POST",
        body,
      }),
      invalidatesTags: ["RepairBrain"],
    }),
    deleteWorkspaceConnector: builder.mutation<{ ok: boolean }, string>({
      query: (id) => ({ url: `/api/repair-brain/connectors/${id}`, method: "DELETE" }),
      invalidatesTags: ["RepairBrain"],
    }),
    createWorkspaceMeasurementPoint: builder.mutation<MeasurementPointDTO, { body: Record<string, unknown> }>({
      query: ({ body }) => ({ url: "/api/repair-brain/measurement-points", method: "POST", body }),
      invalidatesTags: ["RepairBrain"],
    }),
    updateWorkspaceMeasurementPoint: builder.mutation<
      MeasurementPointDTO,
      { id: string; body: Record<string, unknown> }
    >({
      query: ({ id, body }) => ({ url: `/api/repair-brain/measurement-points/${id}`, method: "PATCH", body }),
      invalidatesTags: ["RepairBrain"],
    }),
    deleteWorkspaceMeasurementPoint: builder.mutation<{ ok: boolean }, string>({
      query: (id) => ({ url: `/api/repair-brain/measurement-points/${id}`, method: "DELETE" }),
      invalidatesTags: ["RepairBrain"],
    }),
    createWorkspaceErrorCode: builder.mutation<EquipmentErrorCodeDTO, { body: Record<string, unknown> }>({
      query: ({ body }) => ({ url: "/api/repair-brain/errors", method: "POST", body }),
      invalidatesTags: ["RepairBrain"],
    }),
    updateWorkspaceErrorCode: builder.mutation<EquipmentErrorCodeDTO, { id: string; body: Record<string, unknown> }>({
      query: ({ id, body }) => ({ url: `/api/repair-brain/errors/${id}`, method: "PATCH", body }),
      invalidatesTags: ["RepairBrain"],
    }),
    deleteWorkspaceErrorCode: builder.mutation<{ ok: boolean }, string>({
      query: (id) => ({ url: `/api/repair-brain/errors/${id}`, method: "DELETE" }),
      invalidatesTags: ["RepairBrain"],
    }),
    createWorkspaceSequence: builder.mutation<OperatingSequenceDTO, { body: Record<string, unknown> }>({
      query: ({ body }) => ({ url: "/api/repair-brain/sequences", method: "POST", body }),
      invalidatesTags: ["RepairBrain"],
    }),
    updateWorkspaceSequence: builder.mutation<OperatingSequenceDTO, { id: string; body: Record<string, unknown> }>({
      query: ({ id, body }) => ({ url: `/api/repair-brain/sequences/${id}`, method: "PATCH", body }),
      invalidatesTags: ["RepairBrain"],
    }),
    deleteWorkspaceSequence: builder.mutation<{ ok: boolean }, string>({
      query: (id) => ({ url: `/api/repair-brain/sequences/${id}`, method: "DELETE" }),
      invalidatesTags: ["RepairBrain"],
    }),
    createWorkspaceArticle: builder.mutation<KnowledgeArticleDTO, { body: Record<string, unknown> }>({
      query: ({ body }) => ({ url: "/api/repair-brain/articles", method: "POST", body }),
      invalidatesTags: ["RepairBrain"],
    }),
    updateWorkspaceArticle: builder.mutation<KnowledgeArticleDTO, { id: string; body: Record<string, unknown> }>({
      query: ({ id, body }) => ({ url: `/api/repair-brain/articles/${id}`, method: "PATCH", body }),
      invalidatesTags: ["RepairBrain"],
    }),
    deleteWorkspaceArticle: builder.mutation<{ ok: boolean }, string>({
      query: (id) => ({ url: `/api/repair-brain/articles/${id}`, method: "DELETE" }),
      invalidatesTags: ["RepairBrain"],
    }),
    createWorkspaceEdge: builder.mutation<KnowledgeEdgeDTO, { body: Record<string, unknown> }>({
      query: ({ body }) => ({ url: "/api/repair-brain/edges", method: "POST", body }),
      invalidatesTags: ["RepairBrain"],
    }),
    deleteWorkspaceEdge: builder.mutation<{ ok: boolean }, string>({
      query: (id) => ({ url: `/api/repair-brain/edges/${id}`, method: "DELETE" }),
      invalidatesTags: ["RepairBrain"],
    }),

    documentsHub: builder.query<DocumentHubEntryDTO[], void>({
      query: () => "/api/documents",
      providesTags: ["Document"],
    }),

    // ── Newsletter ──
    newsletterSubscribers: builder.query<NewsletterSubscribersResponseDTO, { skip?: number; take?: number; search?: string; status?: string }>({
      query: (params) => {
        const qs = new URLSearchParams();
        if (params?.skip) qs.set("skip", String(params.skip));
        if (params?.take) qs.set("take", String(params.take));
        if (params?.search) qs.set("search", params.search);
        if (params?.status) qs.set("status", params.status);
        const suffix = qs.toString();
        return `/api/newsletter${suffix ? `?${suffix}` : ""}`;
      },
      providesTags: ["Newsletter"],
    }),
    updateNewsletterSubscriber: builder.mutation<NewsletterSubscriberDTO, { id: string; data: UpdateNewsletterSubscriberPayload }>({
      query: ({ id, data }) => ({ url: `/api/newsletter/${id}`, method: "PATCH", body: data }),
      invalidatesTags: ["Newsletter"],
    }),

    // ── Content Studio ──
    contentItems: builder.query<ContentListResponseDTO, { skip?: number; take?: number; status?: string; type?: string; search?: string }>({
      query: (params) => {
        const qs = new URLSearchParams();
        if (params?.skip) qs.set("skip", String(params.skip));
        if (params?.take) qs.set("take", String(params.take));
        if (params?.status) qs.set("status", params.status);
        if (params?.type) qs.set("type", params.type);
        if (params?.search) qs.set("search", params.search);
        const suffix = qs.toString();
        return `/api/content${suffix ? `?${suffix}` : ""}`;
      },
      providesTags: ["Content"],
    }),
    contentItem: builder.query<ContentDetailDTO, string>({
      query: (id) => `/api/content/${id}`,
      providesTags: (_result, _error, id) => [{ type: "Content", id }],
    }),
    createContentItem: builder.mutation<ContentItemDTO, CreateContentPayload>({
      query: (body) => ({ url: "/api/content", method: "POST", body }),
      invalidatesTags: ["Content"],
    }),
    patchContentItem: builder.mutation<ContentItemDTO, { id: string; data: Partial<CreateContentPayload> }>({
      query: ({ id, data }) => ({ url: `/api/content/${id}`, method: "PATCH", body: data }),
      invalidatesTags: (_result, _error, arg) => [{ type: "Content", id: arg.id }],
    }),
    deleteContentItem: builder.mutation<{ ok: true }, string>({
      query: (id) => ({ url: `/api/content/${id}`, method: "DELETE" }),
      invalidatesTags: ["Content"],
    }),
    submitContentReview: builder.mutation<{ status: string }, string>({
      query: (id) => ({ url: `/api/content/${id}/submit-review`, method: "POST" }),
      invalidatesTags: (_result, _error, id) => [{ type: "Content", id }],
    }),
    approveContent: builder.mutation<{ status: string }, string>({
      query: (id) => ({ url: `/api/content/${id}/approve`, method: "POST" }),
      invalidatesTags: (_result, _error, id) => [{ type: "Content", id }],
    }),
    rejectContent: builder.mutation<{ status: string }, string>({
      query: (id) => ({ url: `/api/content/${id}/reject`, method: "POST" }),
      invalidatesTags: (_result, _error, id) => [{ type: "Content", id }],
    }),
    publishContent: builder.mutation<PublishOutcomeDTO, { id: string; channels?: PublishingChannel[]; scheduledAt?: string }>({
      query: ({ id, channels, scheduledAt }) => ({ url: `/api/content/${id}/publish`, method: "POST", body: { channels, scheduledAt } }),
      invalidatesTags: (_result, _error, arg) => [{ type: "Content", id: arg.id }, "Publication"],
    }),
    scheduleContent: builder.mutation<PublishOutcomeDTO, { id: string; channels?: PublishingChannel[]; scheduledAt: string }>({
      query: ({ id, channels, scheduledAt }) => ({ url: `/api/content/${id}/schedule`, method: "POST", body: { channels, scheduledAt } }),
      invalidatesTags: (_result, _error, arg) => [{ type: "Content", id: arg.id }, "Publication"],
    }),
    unpublishContent: builder.mutation<{ contentId: string; removedExternal: number; archived: boolean }, string>({
      query: (id) => ({ url: `/api/content/${id}/unpublish`, method: "POST" }),
      invalidatesTags: (_result, _error, id) => [{ type: "Content", id }, "Publication"],
    }),
    upsertContentVariant: builder.mutation<
      ChannelVariantDTO,
      { id: string; channel: string; data: { enabled?: boolean; titleOverride?: string | null; bodyOverride?: string | null; caption?: string | null; mediaOverrideId?: string | null; linkBehavior?: string | null; hashtags?: string[] } }
    >({
      query: ({ id, channel, data }) => ({ url: `/api/content/${id}/variants/${channel}`, method: "PUT", body: data }),
      invalidatesTags: (_result, _error, arg) => [{ type: "Content", id: arg.id }],
    }),
    contentCategories: builder.query<ContentCategoryDTO[], void>({
      query: () => "/api/content/categories",
      providesTags: ["Content"],
    }),
    createContentCategory: builder.mutation<ContentCategoryDTO, { name: string; description?: string }>({
      query: (body) => ({ url: "/api/content/categories", method: "POST", body }),
      invalidatesTags: ["Content"],
    }),
    contentTags: builder.query<{ id: string; orgId: string; name: string; slug: string }[], void>({
      query: () => "/api/content/tags",
      providesTags: ["Content"],
    }),
    contentMedia: builder.query<ContentMediaDTO[], void>({
      query: () => "/api/content/media",
      providesTags: ["Content"],
    }),
    uploadContentMedia: builder.mutation<ContentMediaDTO, File>({
      query: (file) => {
        const body = new FormData();
        body.append("file", file);
        return { url: "/api/content/media", method: "POST", body };
      },
      invalidatesTags: ["Content"],
    }),
    patchContentMedia: builder.mutation<ContentMediaDTO, { id: string; data: { altText?: string | null; caption?: string | null; approvedForMarketing?: boolean; useFor?: MediaUseFor; tags?: string[]; archived?: boolean } }>({
      query: ({ id, data }) => ({ url: `/api/content/media/${id}`, method: "PATCH", body: data }),
      invalidatesTags: (r, _e, arg) => [{ type: "Content", id: arg.id }, "Content"],
    }),

    // ── Image gallery ──
    // Every gallery read is parameterised so the filter bar can drive the grid
    // server-side. The old `contentMedia` query above stays for the small
    // media strip inside the content editor, which wants everything at once.
    mediaGallery: builder.query<ContentMediaDTO[], ContentMediaQuery>({
      query: (q) => {
        const params = new URLSearchParams();
        if (q.useFor) params.set("useFor", q.useFor);
        if (q.source) params.set("source", q.source);
        if (q.tags?.length) params.set("tags", q.tags.join(","));
        if (q.search) params.set("search", q.search);
        if (q.archived !== undefined) params.set("archived", String(q.archived));
        if (q.limit !== undefined) params.set("limit", String(q.limit));
        if (q.offset !== undefined) params.set("offset", String(q.offset));
        const qs = params.toString();
        return { url: `/api/content/media${qs ? `?${qs}` : ""}` };
      },
      // The grid is a filtered view, so the id-based tag cannot keep it honest
      // on its own — any label change has to refetch.
      providesTags: ["Content"],
    }),
    mediaFacets: builder.query<ContentMediaFacetsDTO, Pick<ContentMediaQuery, "useFor" | "tags" | "search" | "source" | "archived">>({
      query: (q) => {
        const params = new URLSearchParams();
        if (q.useFor) params.set("useFor", q.useFor);
        if (q.source) params.set("source", q.source);
        if (q.tags?.length) params.set("tags", q.tags.join(","));
        if (q.search) params.set("search", q.search);
        if (q.archived !== undefined) params.set("archived", String(q.archived));
        const qs = params.toString();
        return { url: `/api/content/media/facets${qs ? `?${qs}` : ""}` };
      },
      providesTags: ["Content"],
    }),
    /** Gallery dropzone: label while uploading so nothing lands unlabelled. */
    uploadGalleryMedia: builder.mutation<ContentMediaDTO, { file: File; useFor?: MediaUseFor; tags?: string[]; altText?: string }>({
      query: ({ file, useFor, tags, altText }) => {
        const body = new FormData();
        body.append("file", file);
        if (useFor) body.append("useFor", useFor);
        if (tags?.length) body.append("tags", tags.join(","));
        if (altText) body.append("altText", altText);
        return { url: "/api/content/media", method: "POST", body };
      },
      invalidatesTags: ["Content"],
    }),
    /** One labelling change applied to many assets — the gallery's multi-select. */
    bulkLabelContentMedia: builder.mutation<{ updated: number; items: ContentMediaDTO[] }, { ids: string[]; useFor?: MediaUseFor; tags?: string[]; archived?: boolean }>({
      query: ({ ids, ...data }) => ({ url: "/api/content/media", method: "PATCH", body: { ids, ...data } }),
      invalidatesTags: ["Content"],
    }),

    // ── Publishing ──
    contentPublications: builder.query<{ items: ChannelPublicationDTO[]; total: number }, { skip?: number; take?: number; status?: string }>({
      query: (params) => {
        const qs = new URLSearchParams();
        if (params?.skip) qs.set("skip", String(params.skip));
        if (params?.take) qs.set("take", String(params.take));
        if (params?.status) qs.set("status", params.status);
        const suffix = qs.toString();
        return `/api/content/publications${suffix ? `?${suffix}` : ""}`;
      },
      providesTags: ["Publication"],
    }),
    retryPublication: builder.mutation<ChannelPublicationDTO, string>({
      query: (id) => ({ url: `/api/content/publications/${id}/retry`, method: "POST" }),
      invalidatesTags: ["Publication"],
    }),
    publicationAttempts: builder.query<PublicationAttemptDTO[], string>({
      query: (id) => `/api/content/publications/${id}/attempts`,
      providesTags: (_result, _error, id) => [{ type: "Publication", id }],
    }),

    // ── Connections ──
    publishingConnections: builder.query<ConnectionsResponseDTO, void>({
      query: () => "/api/connections",
      providesTags: ["Connection"],
    }),
    oauthConnectionStart: builder.mutation<{ url: string; state: string }, PublishingChannel>({
      query: (channel) => ({ url: `/api/connections/${channel}/oauth/start`, method: "POST", body: {} }),
    }),
    oauthConnectionCallback: builder.mutation<{ channel: string; status: string }, { channel: PublishingChannel; code: string; state: string }>({
      query: ({ channel, code, state }) => ({ url: `/api/connections/${channel}/oauth/callback`, method: "POST", body: { code, state } }),
      invalidatesTags: ["Connection"],
    }),
    disconnectConnection: builder.mutation<{ channel: string; status: string }, PublishingChannel>({
      query: (channel) => ({ url: `/api/connections/${channel}/disconnect`, method: "POST", body: {} }),
      invalidatesTags: ["Connection"],
    }),
    validateConnection: builder.mutation<{ valid: boolean; accountName?: string | null; accountId?: string | null; errorCode?: string | null; errorMessage?: string | null }, PublishingChannel>({
      query: (channel) => ({ url: `/api/connections/${channel}/validate`, method: "POST", body: {} }),
      invalidatesTags: ["Connection"],
    }),
    selectChannelPage: builder.mutation<
      { channel: string; status: string; accountName?: string | null; accountId?: string | null },
      { channel: PublishingChannel; pageId: string }
    >({
      query: ({ channel, pageId }) => ({ url: `/api/connections/${channel}/select-page`, method: "POST", body: { pageId } }),
      invalidatesTags: ["Connection"],
    }),

    // ── AI automation ──
    aiSettings: builder.query<AiAutomationSettingsDTO, void>({
      query: () => "/api/ai/settings",
      providesTags: ["Ai"],
    }),
    updateAiSettings: builder.mutation<AiAutomationSettingsDTO, Partial<AiAutomationSettingsDTO>>({
      query: (body) => ({ url: "/api/ai/settings", method: "PUT", body }),
      invalidatesTags: ["Ai"],
    }),
    aiProviders: builder.query<AiProviderConfigDTO[], void>({
      query: () => "/api/ai/providers",
      providesTags: ["Ai"],
    }),
    saveAiProvider: builder.mutation<AiProviderConfigDTO, { provider: AiProviderId; body: Partial<AiProviderConfigWrite> }>({
      query: ({ provider, body }) => ({ url: `/api/ai/providers/${provider}`, method: "PUT", body }),
      invalidatesTags: ["Ai"],
    }),
    probeAiProvider: builder.mutation<{ provider: AiProviderId; status: AiProviderStatus; lastError: string | null; latencyMs: number }, AiProviderId>({
      query: (provider) => ({ url: `/api/ai/providers/${provider}/probe`, method: "POST", body: {} }),
      invalidatesTags: ["Ai"],
    }),

aiHealth: builder.query<Record<string, unknown>, void>({
      query: () => "/api/ai/health",
      providesTags: ["Ai"],
    }),
    aiRuns: builder.query<{ items: AiRunDTO[]; total: number }, { skip?: number; take?: number; state?: AiRunState }>({
      query: (params) => ({ url: "/api/ai/runs", params: params as Record<string, unknown> }),
      providesTags: ["Ai"],
    }),
    aiRun: builder.query<AiRunDTO, string>({
      query: (id) => `/api/ai/runs/${id}`,
      providesTags: ["Ai"],
    }),
    triggerAiRun: builder.mutation<
      { runId: string; state: string; queued: boolean; reason?: string },
      { isoDate: string; slot: AiSlot }
    >({
      query: (body) => ({ url: "/api/ai/trigger", method: "POST", body }),
      invalidatesTags: ["Ai"],
    }),
    cancelAiRun: builder.mutation<{ id: string; state: string }, { id: string; reason?: string }>({
      query: ({ id, reason }) => ({ url: `/api/ai/runs/${id}/cancel`, method: "POST", body: { reason } }),
      invalidatesTags: ["Ai"],
    }),
    retryAiRun: builder.mutation<{ runId: string; state: string }, string>({
      query: (id) => ({ url: `/api/ai/runs/${id}/retry`, method: "POST" }),
      invalidatesTags: ["Ai"],
    }),
    aiUsage: builder.query<AiUsageAnalyticsPayload, void>({
      query: () => "/api/ai/usage",
      providesTags: ["Ai"],
    }),
aiReserve: builder.query<Record<string, unknown>, void>({
      query: () => "/api/ai/reserve",
      providesTags: ["Ai"],
    }),

    // ── Finance ──────────────────────────────────────────────────────────
    financeDashboard: builder.query<FinanceDashboardDTO, void>({
      query: () => "/api/finance/dashboard",
      providesTags: ["Finance"],
    }),
    jobCosting: builder.query<JobCostingDTO[], { jobId?: string } | void>({
      query: (params) => ({ url: "/api/finance/job-costing", params: params as Record<string, unknown> | undefined }),
      providesTags: ["Finance"],
    }),
    expenseCategories: builder.query<ExpenseCategoryDTO[], void>({
      query: () => "/api/finance/expense-categories",
      providesTags: ["Finance"],
    }),
    createExpenseCategory: builder.mutation<ExpenseCategoryDTO, { name: string }>({
      query: (body) => ({ url: "/api/finance/expense-categories", method: "POST", body }),
      invalidatesTags: ["Finance"],
    }),
    patchExpenseCategory: builder.mutation<ExpenseCategoryDTO, { id: string; data: { name?: string } }>({
      query: ({ id, data }) => ({ url: `/api/finance/expense-categories/${id}`, method: "PATCH", body: data }),
      invalidatesTags: ["Finance"],
    }),
    deleteExpenseCategory: builder.mutation<{ ok: boolean }, string>({
      query: (id) => ({ url: `/api/finance/expense-categories/${id}`, method: "DELETE" }),
      invalidatesTags: ["Finance"],
    }),
    costCenters: builder.query<CostCenterDTO[], void>({
      query: () => "/api/finance/cost-centers",
      providesTags: ["Finance"],
    }),
    createCostCenter: builder.mutation<CostCenterDTO, { name: string; code?: string; description?: string | null }>({
      query: (body) => ({ url: "/api/finance/cost-centers", method: "POST", body }),
      invalidatesTags: ["Finance"],
    }),
    patchCostCenter: builder.mutation<CostCenterDTO, { id: string; data: { name?: string; code?: string; description?: string | null } }>({
      query: ({ id, data }) => ({ url: `/api/finance/cost-centers/${id}`, method: "PATCH", body: data }),
      invalidatesTags: ["Finance"],
    }),
    deleteCostCenter: builder.mutation<{ ok: boolean }, string>({
      query: (id) => ({ url: `/api/finance/cost-centers/${id}`, method: "DELETE" }),
      invalidatesTags: ["Finance"],
    }),
    seedFinanceSetup: builder.mutation<
      { createdCategories: number; createdCostCenters: number; skippedCategories: number; skippedCostCenters: number },
      { categories: string[]; costCenters: Array<{ name: string; code?: string; description?: string | null }> }
    >({
      query: (body) => ({ url: "/api/finance/seed-setup", method: "POST", body }),
      invalidatesTags: ["Finance"],
    }),
    expenses: builder.query<ExpenseDTO[], void>({
      query: () => "/api/finance/expenses",
      providesTags: ["Finance"],
    }),
    expense: builder.query<ExpenseDTO, string>({
      query: (id) => `/api/finance/expenses/${id}`,
      providesTags: ["Finance"],
    }),
    createExpense: builder.mutation<
      ExpenseDTO,
      {
        title: string;
        description?: string | null;
        amountCents: number;
        momoFeeCents?: number;
        paymentMethod?: string;
        categoryId?: string | null;
        costCenterId?: string | null;
        jobId?: string | null;
        equipmentId?: string | null;
        submitImmediately?: boolean;
      }
    >({
      query: (body) => ({ url: "/api/finance/expenses", method: "POST", body }),
      invalidatesTags: ["Finance"],
    }),
    patchExpense: builder.mutation<ExpenseDTO, { id: string; data: Record<string, unknown> }>({
      query: ({ id, data }) => ({ url: `/api/finance/expenses/${id}`, method: "PATCH", body: data }),
      invalidatesTags: ["Finance"],
    }),
    expenseTransition: builder.mutation<ExpenseDTO, { id: string; action: "submit" | "review" | "approve" | "reject" | "pay" | "void"; body?: Record<string, unknown> }>({
      query: ({ id, action, body }) => ({ url: `/api/finance/expenses/${id}/${action}`, method: "POST", body }),
      invalidatesTags: ["Finance"],
    }),
    deleteExpense: builder.mutation<{ ok: boolean }, string>({
      query: (id) => ({ url: `/api/finance/expenses/${id}`, method: "DELETE" }),
      invalidatesTags: ["Finance"],
    }),
    uploadExpenseReceipt: builder.mutation<ExpenseDTO, { id: string; file: File }>({
      query: ({ id, file }) => {
        const body = new FormData();
        body.append("file", file);
        return { url: `/api/finance/expenses/${id}/receipt`, method: "POST", body };
      },
      invalidatesTags: ["Finance"],
    }),
    deleteExpenseReceipts: builder.mutation<ExpenseDTO, string>({
      query: (id) => ({ url: `/api/finance/expenses/${id}/receipts`, method: "DELETE" }),
      invalidatesTags: ["Finance"],
    }),
    supplierBills: builder.query<SupplierBillDTO[], void>({
      query: () => "/api/finance/bills",
      providesTags: ["Finance"],
    }),
    supplierBill: builder.query<SupplierBillDTO, string>({
      query: (id) => `/api/finance/bills/${id}`,
      providesTags: ["Finance"],
    }),
    createSupplierBill: builder.mutation<
      SupplierBillDTO,
      {
        supplierName: string;
        supplierReference?: string | null;
        categoryId?: string | null;
        costCenterId?: string | null;
        jobId?: string | null;
        issueDate: string;
        dueDate?: string | null;
        taxCents?: number;
        notes?: string | null;
        status?: "DRAFT" | "RECEIVED";
        lines: Array<{ description: string; quantity?: number; unitPriceCents: number }>;
      }
    >({
      query: (body) => ({ url: "/api/finance/bills", method: "POST", body }),
      invalidatesTags: ["Finance"],
    }),
    patchSupplierBill: builder.mutation<SupplierBillDTO, { id: string; data: Record<string, unknown> }>({
      query: ({ id, data }) => ({ url: `/api/finance/bills/${id}`, method: "PATCH", body: data }),
      invalidatesTags: ["Finance"],
    }),
    billTransition: builder.mutation<SupplierBillDTO, { id: string; action: "approve" | "dispute" | "void"; body?: { reason?: string } }>({
      query: ({ id, action, body }) => ({ url: `/api/finance/bills/${id}/${action}`, method: "POST", body }),
      invalidatesTags: ["Finance"],
    }),
    deleteSupplierBill: builder.mutation<{ ok: boolean }, string>({
      query: (id) => ({ url: `/api/finance/bills/${id}`, method: "DELETE" }),
      invalidatesTags: ["Finance"],
    }),
    addBillPayment: builder.mutation<SupplierBillDTO, { id: string; amountCents: number; method?: string; reference?: string | null; paidAt?: string }>({
      query: ({ id, ...body }) => ({ url: `/api/finance/bills/${id}/payments`, method: "POST", body }),
      invalidatesTags: ["Finance"],
    }),
    deleteBillPayment: builder.mutation<SupplierBillDTO, { id: string; paymentId: string }>({
      query: ({ id, paymentId }) => ({ url: `/api/finance/bills/${id}/payments/${paymentId}`, method: "DELETE" }),
      invalidatesTags: ["Finance"],
    }),
    recurringBills: builder.query<RecurringBillDTO[], void>({
      query: () => "/api/finance/recurring-bills",
      providesTags: ["Finance"],
    }),
    createRecurringBill: builder.mutation<RecurringBillDTO, Record<string, unknown>>({
      query: (body) => ({ url: "/api/finance/recurring-bills", method: "POST", body }),
      invalidatesTags: ["Finance"],
    }),
    patchRecurringBill: builder.mutation<RecurringBillDTO, { id: string; data: Record<string, unknown> }>({
      query: ({ id, data }) => ({ url: `/api/finance/recurring-bills/${id}`, method: "PATCH", body: data }),
      invalidatesTags: ["Finance"],
    }),
    deleteRecurringBill: builder.mutation<{ ok: boolean }, string>({
      query: (id) => ({ url: `/api/finance/recurring-bills/${id}`, method: "DELETE" }),
      invalidatesTags: ["Finance"],
    }),
    generateRecurringBill: builder.mutation<RecurringBillDTO, string>({
      query: (id) => ({ url: `/api/finance/recurring-bills/${id}/generate`, method: "POST", body: {} }),
      invalidatesTags: ["Finance"],
    }),
    cashAdvances: builder.query<CashAdvanceDTO[], void>({
      query: () => "/api/finance/advances",
      providesTags: ["Finance"],
    }),
    cashAdvance: builder.query<CashAdvanceDTO, string>({
      query: (id) => `/api/finance/advances/${id}`,
      providesTags: ["Finance"],
    }),
    createCashAdvance: builder.mutation<CashAdvanceDTO, Record<string, unknown>>({
      query: (body) => ({ url: "/api/finance/advances", method: "POST", body }),
      invalidatesTags: ["Finance"],
    }),
    patchCashAdvance: builder.mutation<CashAdvanceDTO, { id: string; data: Record<string, unknown> }>({
      query: ({ id, data }) => ({ url: `/api/finance/advances/${id}`, method: "PATCH", body: data }),
      invalidatesTags: ["Finance"],
    }),
    advanceTransition: builder.mutation<CashAdvanceDTO, { id: string; action: "approve" | "disburse" | "cancel"; body?: Record<string, unknown> }>({
      query: ({ id, action, body }) => ({ url: `/api/finance/advances/${id}/${action}`, method: "POST", body }),
      invalidatesTags: ["Finance"],
    }),
    settleAdvance: builder.mutation<CashAdvanceDTO, { id: string; settledCents: number; description?: string | null; expenseIds?: string[] }>({
      query: ({ id, ...body }) => ({ url: `/api/finance/advances/${id}/settle`, method: "POST", body }),
      invalidatesTags: ["Finance"],
    }),
    deleteCashAdvance: builder.mutation<{ ok: boolean }, string>({
      query: (id) => ({ url: `/api/finance/advances/${id}`, method: "DELETE" }),
      invalidatesTags: ["Finance"],
    }),
    reimbursements: builder.query<ReimbursementDTO[], void>({
      query: () => "/api/finance/reimbursements",
      providesTags: ["Finance"],
    }),
    reimbursement: builder.query<ReimbursementDTO, string>({
      query: (id) => `/api/finance/reimbursements/${id}`,
      providesTags: ["Finance"],
    }),
    createReimbursement: builder.mutation<ReimbursementDTO, Record<string, unknown>>({
      query: (body) => ({ url: "/api/finance/reimbursements", method: "POST", body }),
      invalidatesTags: ["Finance"],
    }),
    patchReimbursement: builder.mutation<ReimbursementDTO, { id: string; data: Record<string, unknown> }>({
      query: ({ id, data }) => ({ url: `/api/finance/reimbursements/${id}`, method: "PATCH", body: data }),
      invalidatesTags: ["Finance"],
    }),
    reimbursementTransition: builder.mutation<ReimbursementDTO, { id: string; action: "approve" | "pay" | "reject"; body?: { reason?: string } }>({
      query: ({ id, action, body }) => ({ url: `/api/finance/reimbursements/${id}/${action}`, method: "POST", body }),
      invalidatesTags: ["Finance"],
    }),
    uploadReimbursementReceipt: builder.mutation<ReimbursementDTO, { id: string; file: File }>({
      query: ({ id, file }) => {
        const body = new FormData();
        body.append("file", file);
        return { url: `/api/finance/reimbursements/${id}/receipt`, method: "POST", body };
      },
      invalidatesTags: ["Finance"],
    }),
    deleteReimbursement: builder.mutation<{ ok: boolean }, string>({
      query: (id) => ({ url: `/api/finance/reimbursements/${id}`, method: "DELETE" }),
      invalidatesTags: ["Finance"],
    }),
    pettyCashFunds: builder.query<PettyCashFundDTO[], void>({
      query: () => "/api/finance/petty-cash",
      providesTags: ["Finance"],
    }),
    pettyCashTransactions: builder.query<PettyCashTransactionDTO[], string>({
      query: (id) => `/api/finance/petty-cash/${id}/transactions`,
      providesTags: ["Finance"],
    }),
    createPettyCashFund: builder.mutation<PettyCashFundDTO, { name: string; custodianId?: string | null; openingBalanceCents?: number }>({
      query: (body) => ({ url: "/api/finance/petty-cash", method: "POST", body }),
      invalidatesTags: ["Finance"],
    }),
    patchPettyCashFund: builder.mutation<PettyCashFundDTO, { id: string; data: { name?: string; custodianId?: string | null } }>({
      query: ({ id, data }) => ({ url: `/api/finance/petty-cash/${id}`, method: "PATCH", body: data }),
      invalidatesTags: ["Finance"],
    }),
    pettyCashOperate: builder.mutation<PettyCashFundDTO, { id: string; action: "deposit" | "expense" | "close"; body?: Record<string, unknown> }>({
      query: ({ id, action, body }) => ({ url: `/api/finance/petty-cash/${id}/${action}`, method: "POST", body }),
      invalidatesTags: ["Finance"],
    }),
    budgets: builder.query<BudgetDTO[], { period?: string } | void>({
      query: (params) => ({ url: "/api/finance/budgets", params: params as Record<string, unknown> | undefined }),
      providesTags: ["Finance"],
    }),
    createBudget: builder.mutation<BudgetDTO, { period: string; label?: string | null; costCenterId?: string | null; lines: Array<{ categoryId?: string | null; plannedCents: number }> }>({
      query: (body) => ({ url: "/api/finance/budgets", method: "POST", body }),
      invalidatesTags: ["Finance"],
    }),
    patchBudget: builder.mutation<BudgetDTO, { id: string; data: Record<string, unknown> }>({
      query: ({ id, data }) => ({ url: `/api/finance/budgets/${id}`, method: "PATCH", body: data }),
      invalidatesTags: ["Finance"],
    }),
    deleteBudget: builder.mutation<{ ok: boolean }, string>({
      query: (id) => ({ url: `/api/finance/budgets/${id}`, method: "DELETE" }),
      invalidatesTags: ["Finance"],
    }),
    financeReport: builder.query<FinanceReportRowDTO, { kind: "expenses" | "payables-aging" | "budget-analysis" | "job-costing"; period?: string }>({
      query: ({ kind, ...params }) => ({ url: `/api/finance/reports/${kind}`, params }),
      providesTags: ["Finance"],
    }),

    // ── Billing (revenue documents, finance-tagged) ──
    billingInvoices: builder.query<InvoiceDTO[], void>({
      query: () => "/api/invoices",
      providesTags: (result) => Array.isArray(result) ? ["Invoice", ...result.map(({ id }) => ({ type: "Invoice" as const, id }))] : ["Invoice"],
    }),
    billingInvoice: builder.query<InvoiceDetail, string>({
      query: (id) => `/api/invoices/${id}`,
      providesTags: (_result, _error, id) => [{ type: "Invoice", id }],
    }),
    billingEstimates: builder.query<Estimate[], void>({
      query: () => "/api/estimates",
      providesTags: (result) => Array.isArray(result) ? ["Estimate", ...result.map(({ id }) => ({ type: "Estimate" as const, id }))] : ["Estimate"],
    }),

    // ── Comebacks ──
    comebacks: builder.query<ComebackCaseListItemDTO[], { status?: ComebackStatus; severity?: ComebackSeverity; originalJobId?: string; customerId?: string; q?: string; isRepeat?: boolean }>({
      query: (params) => ({ url: "/api/comebacks", params: params as Record<string, unknown> }),
      providesTags: (result) => Array.isArray(result) ? ["Comeback", ...result.map(({ id }) => ({ type: "Comeback" as const, id }))] : ["Comeback"],
    }),
    comeback: builder.query<ComebackCaseDetailDTO, string>({
      query: (id) => `/api/comebacks/${id}`,
      providesTags: (_result, _error, id) => [{ type: "Comeback", id }],
    }),
    comebackAnalytics: builder.query<ComebackAnalyticsDTO, void>({
      query: () => "/api/comebacks/analytics",
      providesTags: ["Comeback"],
    }),
    comebackTechnicianMetrics: builder.query<ComebackTechnicianMetricDTO[], void>({
      query: () => "/api/comebacks/technician-metrics",
      providesTags: ["Comeback"],
    }),
    jobComebacks: builder.query<ComebackCaseListItemDTO[], string>({
      query: (jobId) => `/api/jobs/${jobId}/comebacks`,
      providesTags: (_result, _error, jobId) => [{ type: "Comeback", id: jobId }],
    }),
    createComeback: builder.mutation<ComebackCaseListItemDTO, { originalJobId: string; complaintSummary?: string; complaintDetails?: string; intakeReason?: string; severity?: ComebackSeverity; equipmentId?: string | null; reportedAt?: string }>({
      query: (body) => ({ url: "/api/comebacks", method: "POST", body }),
      invalidatesTags: ["Comeback"],
    }),
    createComebackFromJob: builder.mutation<ComebackCaseListItemDTO, { jobId: string; complaintSummary?: string; complaintDetails?: string; intakeReason?: string; severity?: ComebackSeverity; equipmentId?: string | null; reportedAt?: string }>({
      query: ({ jobId, ...body }) => ({ url: `/api/jobs/${jobId}/comeback`, method: "POST", body }),
      invalidatesTags: ["Comeback", "Job"],
    }),
    patchComeback: builder.mutation<ComebackCaseDetailDTO, { id: string; data: Record<string, unknown> }>({
      query: ({ id, data }) => ({ url: `/api/comebacks/${id}`, method: "PATCH", body: data }),
      invalidatesTags: (_result, _error, arg) => [{ type: "Comeback", id: arg.id }],
    }),
    comebackTriage: builder.mutation<ComebackCaseDetailDTO, { id: string; body?: { assignedReviewerId?: string | null; assignedTechnicianId?: string | null; note?: string } }>({
      query: ({ id, body }) => ({ url: `/api/comebacks/${id}/triage`, method: "POST", body }),
      invalidatesTags: (_result, _error, arg) => [{ type: "Comeback", id: arg.id }],
    }),
    comebackScheduleJob: builder.mutation<ComebackCaseDetailDTO, { id: string; body?: { title?: string; description?: string; scheduledAt?: string | null; technicianId?: string | null } }>({
      query: ({ id, body }) => ({ url: `/api/comebacks/${id}/jobs`, method: "POST", body }),
      invalidatesTags: (_result, _error, arg) => [{ type: "Comeback", id: arg.id }],
    }),
    comebackClassify: builder.mutation<ComebackCaseDetailDTO, { id: string; body: Record<string, unknown> }>({
      query: ({ id, body }) => ({ url: `/api/comebacks/${id}/classify`, method: "POST", body }),
      invalidatesTags: (_result, _error, arg) => [{ type: "Comeback", id: arg.id }],
    }),
    comebackResolve: builder.mutation<ComebackCaseDetailDTO, { id: string; body: Record<string, unknown> }>({
      query: ({ id, body }) => ({ url: `/api/comebacks/${id}/resolve`, method: "POST", body }),
      invalidatesTags: (_result, _error, arg) => [{ type: "Comeback", id: arg.id }],
    }),
    comebackTransition: builder.mutation<ComebackCaseDetailDTO, { id: string; action: string; body?: Record<string, unknown> }>({
      query: ({ id, action, body }) => ({ url: `/api/comebacks/${id}/${action}`, method: "POST", body }),
      invalidatesTags: (_result, _error, arg) => [{ type: "Comeback", id: arg.id }],
    }),
    comebackAddCost: builder.mutation<ComebackCaseDetailDTO, { id: string; body: Record<string, unknown> }>({
      query: ({ id, body }) => ({ url: `/api/comebacks/${id}/costs`, method: "POST", body }),
      invalidatesTags: (_result, _error, arg) => [{ type: "Comeback", id: arg.id }],
    }),
    comebackAddEvidence: builder.mutation<ComebackCaseDetailDTO, { id: string; body: Record<string, unknown> }>({
      query: ({ id, body }) => ({ url: `/api/comebacks/${id}/evidence`, method: "POST", body }),
      invalidatesTags: (_result, _error, arg) => [{ type: "Comeback", id: arg.id }],
    }),
    comebackAddCorrectiveAction: builder.mutation<ComebackCaseDetailDTO, { id: string; body: Record<string, unknown> }>({
      query: ({ id, body }) => ({ url: `/api/comebacks/${id}/corrective-actions`, method: "POST", body }),
      invalidatesTags: (_result, _error, arg) => [{ type: "Comeback", id: arg.id }],
    }),
    comebackAddCommunication: builder.mutation<ComebackCaseDetailDTO, { id: string; body: Record<string, unknown> }>({
      query: ({ id, body }) => ({ url: `/api/comebacks/${id}/communications`, method: "POST", body }),
      invalidatesTags: (_result, _error, arg) => [{ type: "Comeback", id: arg.id }],
    }),
    comebackKnowledgeProposal: builder.mutation<ComebackCaseDetailDTO, { id: string; body?: { rationale?: string | null } }>({
      query: ({ id, body }) => ({ url: `/api/comebacks/${id}/knowledge-proposal`, method: "POST", body }),
      invalidatesTags: (_result, _error, arg) => [{ type: "Comeback", id: arg.id }],
    }),

    // ── Growth & outreach ──
    growthProspects: builder.query<GrowthProspectDTO[], GrowthProspectListParams>({
      query: (params) => ({ url: "/api/growth/prospects", params: params as Record<string, unknown> }),
      providesTags: (result) => Array.isArray(result)
        ? ["GrowthProspect", ...result.map(({ id }) => ({ type: "GrowthProspect" as const, id }))]
        : ["GrowthProspect"],
    }),
    growthProspect: builder.query<GrowthProspectDTO, string>({
      query: (id) => `/api/growth/prospects/${id}`,
      providesTags: (_result, _error, id) => [{ type: "GrowthProspect", id }],
    }),
    growthDuplicateCheck: builder.query<GrowthDuplicateCheckDTO, { company?: string; email?: string; phone?: string; domain?: string; countryCallingCode?: string }>({
      query: (params) => ({ url: "/api/growth/prospects/duplicates/check", params: params as Record<string, unknown> }),
    }),
    createGrowthProspect: builder.mutation<GrowthProspectDTO, Record<string, unknown>>({
      query: (body) => ({ url: "/api/growth/prospects", method: "POST", body }),
      invalidatesTags: ["GrowthProspect"],
    }),
    updateGrowthProspect: builder.mutation<GrowthProspectDTO, { id: string; data: Record<string, unknown> }>({
      query: ({ id, data }) => ({ url: `/api/growth/prospects/${id}`, method: "PATCH", body: data }),
      invalidatesTags: (_result, _error, arg) => [{ type: "GrowthProspect", id: arg.id }],
    }),
    addGrowthContact: builder.mutation<GrowthContactDetailDTO, { id: string; data: Record<string, unknown> }>({
      query: ({ id, data }) => ({ url: `/api/growth/prospects/${id}/contacts`, method: "POST", body: data }),
      invalidatesTags: (_result, _error, arg) => [{ type: "GrowthProspect", id: arg.id }],
    }),
    mergeGrowthProspect: builder.mutation<{ merged: string; into: string }, { id: string; intoId: string }>({
      query: ({ id, intoId }) => ({ url: `/api/growth/prospects/${id}/merge`, method: "POST", body: { intoId } }),
      invalidatesTags: ["GrowthProspect"],
    }),
    growthSenders: builder.query<GrowthSenderIdentityDTO[], void>({
      query: () => "/api/growth/senders",
      providesTags: ["GrowthSender"],
    }),
    createGrowthSender: builder.mutation<GrowthSenderIdentityDTO, Record<string, unknown>>({
      query: (body) => ({ url: "/api/growth/senders", method: "POST", body }),
      invalidatesTags: ["GrowthSender"],
    }),
    updateGrowthSender: builder.mutation<GrowthSenderIdentityDTO, { id: string; data: Record<string, unknown> }>({
      query: ({ id, data }) => ({ url: `/api/growth/senders/${id}`, method: "PATCH", body: data }),
      invalidatesTags: (_result, _error, arg) => [{ type: "GrowthSender", id: arg.id }],
    }),
    verifyGrowthSender: builder.mutation<GrowthSenderIdentityDTO, { id: string; method: string }>({
      query: ({ id, method }) => ({ url: `/api/growth/senders/${id}/verify`, method: "POST", body: { method } }),
      invalidatesTags: ["GrowthSender"],
    }),
    approveGrowthSenderCold: builder.mutation<GrowthSenderIdentityDTO, { id: string }>({
      query: ({ id }) => ({ url: `/api/growth/senders/${id}/approve-cold`, method: "POST" }),
      invalidatesTags: ["GrowthSender"],
    }),
    revokeGrowthSenderCold: builder.mutation<GrowthSenderIdentityDTO, { id: string }>({
      query: ({ id }) => ({ url: `/api/growth/senders/${id}/revoke-cold`, method: "POST" }),
      invalidatesTags: ["GrowthSender"],
    }),
    growthSuppressions: builder.query<GrowthSuppressionDTO[], { scope?: string; reason?: string } | void>({
      query: (params) => ({ url: "/api/growth/suppressions", params: (params ?? {}) as Record<string, unknown> }),
      providesTags: ["GrowthSuppression"],
    }),
    createGrowthSuppression: builder.mutation<GrowthSuppressionDTO, Record<string, unknown>>({
      query: (body) => ({ url: "/api/growth/suppressions", method: "POST", body }),
      invalidatesTags: ["GrowthSuppression"],
    }),
    deleteGrowthSuppression: builder.mutation<{ deleted: string }, string>({
      query: (id) => ({ url: `/api/growth/suppressions/${id}`, method: "DELETE" }),
      invalidatesTags: ["GrowthSuppression"],
    }),

    growthIntelligenceOverview: builder.query<GrowthIntelligenceOverviewDTO, void>({
      query: () => "/api/growth/intelligence/overview",
      providesTags: ["GrowthIntelligence"],
    }),
    growthKnowledgeFacts: builder.query<GrowthKnowledgeFactDTO[], { status?: string } | void>({
      query: (params) => ({ url: "/api/growth/knowledge/facts", params: (params ?? {}) as Record<string, unknown> }),
      providesTags: ["GrowthIntelligence"],
    }),
    ingestGrowthWebsite: builder.mutation<
      { runId: string; factsCreated: number; missingCategories: string[]; competitorsSuggested: number },
      { website: string }
    >({
      query: (body) => ({ url: "/api/growth/knowledge/ingest/website", method: "POST", body }),
      invalidatesTags: ["GrowthIntelligence"],
    }),
    reviewGrowthKnowledgeFact: builder.mutation<
      GrowthKnowledgeFactDTO,
      { id: string; action: "APPROVE" | "EDIT" | "REJECT" | "OBSOLETE"; subject?: string; rejectedReason?: string }
    >({
      query: ({ id, ...body }) => ({ url: `/api/growth/knowledge/facts/${id}`, method: "PATCH", body }),
      invalidatesTags: ["GrowthIntelligence"],
    }),
    growthCompetitors: builder.query<GrowthCompetitorDTO[], void>({
      query: () => "/api/growth/competitors",
      providesTags: ["GrowthIntelligence"],
    }),
    reviewGrowthCompetitor: builder.mutation<
      GrowthCompetitorDTO,
      { id: string; reviewStatus?: string; classification?: string; reviewNotes?: string }
    >({
      query: ({ id, ...body }) => ({ url: `/api/growth/competitors/${id}`, method: "PATCH", body }),
      invalidatesTags: ["GrowthIntelligence"],
    }),
    growthSectors: builder.query<GrowthSectorDTO[], void>({
      query: () => "/api/growth/sectors",
      providesTags: ["GrowthIntelligence"],
    }),
    growthAutopilotSettings: builder.query<GrowthAutopilotSettingsDTO, void>({
      query: () => "/api/growth/autopilot/settings",
      providesTags: ["GrowthIntelligence"],
    }),
    updateGrowthAutopilotSettings: builder.mutation<GrowthAutopilotSettingsDTO, Record<string, unknown>>({
      query: (body) => ({ url: "/api/growth/autopilot/settings", method: "PATCH", body }),
      invalidatesTags: ["GrowthIntelligence"],
    }),
    pauseGrowthAutopilot: builder.mutation<GrowthAutopilotSettingsDTO, void>({
      query: () => ({ url: "/api/growth/autopilot/pause", method: "POST" }),
      invalidatesTags: ["GrowthIntelligence"],
    }),
    resumeGrowthAutopilot: builder.mutation<GrowthAutopilotSettingsDTO, void>({
      query: () => ({ url: "/api/growth/autopilot/resume", method: "POST" }),
      invalidatesTags: ["GrowthIntelligence"],
    }),
    runGrowthAutopilotCycle: builder.mutation<
      { cycleId: string; mode: string; decisions: number; coldBlocked: boolean; message: string },
      void
    >({
      query: () => ({ url: "/api/growth/autopilot/run-cycle", method: "POST" }),
      invalidatesTags: ["GrowthIntelligence"],
    }),
    growthAutopilotDecisions: builder.query<GrowthAutopilotDecisionDTO[], void>({
      query: () => "/api/growth/autopilot/decisions",
      providesTags: ["GrowthIntelligence"],
    }),
    growthInboxThreads: builder.query<GrowthInboxThreadDTO[], void>({
      query: () => "/api/growth/inbox/threads",
      providesTags: ["GrowthIntelligence"],
    }),
    growthInboxMessages: builder.query<GrowthInboxMessageDTO[], string>({
      query: (id) => `/api/growth/inbox/threads/${id}`,
      providesTags: ["GrowthIntelligence"],
    }),
    growthConversationsSearch: builder.query<
      GrowthInboxThreadDTO[],
      { q?: string; limit?: number; view?: string }
    >({
      query: (params) => ({ url: "/api/growth/conversations/search", params: params as Record<string, unknown> }),
      providesTags: ["GrowthIntelligence"],
    }),
    growthInboxThreadNotes: builder.query<
      { id: string; body: string; assignedTo: string | null; authorName: string | null; createdAt: string }[],
      string
    >({
      query: (threadId) => `/api/growth/inbox/threads/${threadId}/notes`,
      providesTags: ["GrowthIntelligence"],
    }),
    addGrowthInboxThreadNote: builder.mutation<
      { id: string; body: string; assignedTo: string | null; createdAt: string },
      { threadId: string; body: string; assignedTo?: string }
    >({
      query: ({ threadId, ...body }) => ({
        url: `/api/growth/inbox/threads/${threadId}/notes`,
        method: "POST",
        body,
      }),
      invalidatesTags: ["GrowthIntelligence"],
    }),
    patchGrowthInboxThread: builder.mutation<
      Record<string, unknown>,
      { threadId: string; needsHumanReply?: boolean }
    >({
      query: ({ threadId, ...body }) => ({
        url: `/api/growth/inbox/threads/${threadId}`,
        method: "PATCH",
        body,
      }),
      invalidatesTags: ["GrowthIntelligence"],
    }),
    sendGrowthThreadReply: builder.mutation<
      { sent: boolean; duplicate: boolean; outboundMessageId: string },
      { threadId: string; bodyText: string; subject?: string }
    >({
      query: ({ threadId, ...body }) => ({
        url: `/api/growth/conversations/${threadId}/reply`,
        method: "POST",
        body,
      }),
      invalidatesTags: ["GrowthIntelligence"],
    }),
    growthOpportunities: builder.query<GrowthOpportunityDTO[], { stage?: string } | void>({
      query: (params) => ({ url: "/api/growth/opportunities", params: (params ?? {}) as Record<string, unknown> }),
      providesTags: ["GrowthPipeline"],
    }),
    growthMeetings: builder.query<GrowthMeetingDTO[], void>({
      query: () => "/api/growth/meetings",
      providesTags: ["GrowthPipeline"],
    }),
    growthAnalyticsOverview: builder.query<GrowthAnalyticsOverviewDTO, { days?: number } | void>({
      query: (params) => ({ url: "/api/growth/analytics/overview", params: (params ?? {}) as Record<string, unknown> }),
      providesTags: ["GrowthAnalytics"],
    }),
    previewExpleeImport: builder.query<{ rows: unknown[]; source: string; readOnly: boolean }, void>({
      query: () => "/api/growth/import/explee/preview",
    }),
    runExpleeImport: builder.mutation<
      { runId: string; rowsSeen: number; rowsImported: number; previewOnly: boolean },
      { commit?: boolean }
    >({
      query: (body) => ({ url: "/api/growth/import/explee/run", method: "POST", body }),
      invalidatesTags: ["GrowthProspect", "GrowthPipeline"],
    }),

    growthProspectSearch: builder.query<
      GrowthProspectSearchRowDTO[],
      {
        q?: string;
        sectorSlug?: string;
        city?: string;
        minFitScore?: number;
        excludeRejected?: boolean;
        limit?: number;
        offset?: number;
      }
    >({
      query: (params) => ({ url: "/api/growth/prospects/search", params: params as Record<string, unknown> }),
      providesTags: ["GrowthProspect"],
    }),
    rejectGrowthProspect: builder.mutation<Record<string, unknown>, { id: string; reason: string }>({
      query: ({ id, reason }) => ({ url: `/api/growth/prospects/${id}/reject`, method: "POST", body: { reason } }),
      invalidatesTags: ["GrowthProspect"],
    }),
    importGrowthProspectsCsv: builder.mutation<
      { created: number; skipped: number; results: { companyName: string; status: string; reason?: string }[] },
      { csv: string; countryCallingCode?: string }
    >({
      query: (body) => ({ url: "/api/growth/prospects/import/csv", method: "POST", body }),
      invalidatesTags: ["GrowthProspect"],
    }),
    runGrowthDiscovery: builder.mutation<
      { runId: string; prospectsSeen: number; prospectsRescored: number; message: string },
      { sectorSlug: string; city?: string; country?: string }
    >({
      query: (body) => ({ url: "/api/growth/discovery/run", method: "POST", body }),
      invalidatesTags: ["GrowthProspect"],
    }),
    growthAnalyticsFunnel: builder.query<
      { periodDays: number; stages: { stage: string; count: number }[]; coldTransportReady: boolean },
      { days?: number } | void
    >({
      query: (params) => ({ url: "/api/growth/analytics/funnel", params: (params ?? {}) as Record<string, unknown> }),
    }),
    growthSenderHealth: builder.query<
      { senders: GrowthSenderHealthRowDTO[]; coldTransportReady: boolean },
      void
    >({
      query: () => "/api/growth/analytics/sender-health",
    }),
    simulateGrowthAutopilot: builder.mutation<
      {
        simulationId: string;
        summary: string;
        allocations: { sectorId: string; name: string; previousAllocation: number; newAllocation: number; reasoning: string }[];
      },
      { dailyCapacity?: number } | void
    >({
      query: (body) => ({ url: "/api/growth/autopilot/simulate", method: "POST", body: body ?? {} }),
    }),

    // ── Campaigns ────────────────────────────────────────────────────────
    growthCampaigns: builder.query<GrowthCampaignDTO[], { status?: GrowthCampaignStatus; purpose?: GrowthCampaignPurpose; limit?: number; offset?: number } | void>({
      query: (params) => ({ url: "/api/growth/campaigns", params: (params ?? {}) as Record<string, unknown> }),
      providesTags: ["GrowthCampaign"],
    }),
    growthCampaign: builder.query<GrowthCampaignDetailDTO, string>({
      query: (id) => `/api/growth/campaigns/${id}`,
      providesTags: (_r, _e, id) => [{ type: "GrowthCampaign", id }],
    }),
    createGrowthCampaign: builder.mutation<{ campaign: GrowthCampaignDTO }, Record<string, unknown>>({
      query: (body) => ({ url: "/api/growth/campaigns", method: "POST", body }),
      invalidatesTags: ["GrowthCampaign"],
    }),
    updateGrowthCampaign: builder.mutation<{ campaign: GrowthCampaignDTO }, { id: string; data: Record<string, unknown> }>({
      query: ({ id, data }) => ({ url: `/api/growth/campaigns/${id}`, method: "PATCH", body: data }),
      invalidatesTags: (_r, _e, { id }) => [{ type: "GrowthCampaign", id }],
    }),
    saveGrowthCampaignStep: builder.mutation<{ step: GrowthCampaignStepDTO }, { id: string; data: Record<string, unknown> }>({
      query: ({ id, data }) => ({ url: `/api/growth/campaigns/${id}/steps`, method: "POST", body: data }),
      invalidatesTags: (_r, _e, { id }) => [{ type: "GrowthCampaign", id }],
    }),
    addGrowthCampaignRecipients: builder.mutation<{ inserted: number; skipped: number }, { id: string; items: { prospectId: string; contactDetailId: string }[] }>({
      query: ({ id, items }) => ({ url: `/api/growth/campaigns/${id}/recipients`, method: "POST", body: { items } }),
      invalidatesTags: (_r, _e, { id }) => [
        { type: "GrowthCampaign", id },
        { type: "GrowthCampaignRecipient", id },
      ],
    }),
    growthCampaignRecipients: builder.query<GrowthCampaignRecipientRowDTO[], { id: string; limit?: number; offset?: number }>({
      query: ({ id, ...params }) => ({ url: `/api/growth/campaigns/${id}/recipients`, params: params as Record<string, unknown> }),
      providesTags: (_r, _e, { id }) => [{ type: "GrowthCampaignRecipient", id }],
    }),
    stopGrowthRecipient: builder.mutation<{ recipient: { id: string } }, { id: string }>({
      query: ({ id }) => ({ url: `/api/growth/recipients/${id}/stop`, method: "POST" }),
      invalidatesTags: ["GrowthCampaignRecipient", "GrowthCampaign"],
    }),
    startGrowthCampaignResearch: builder.mutation<{ campaign: GrowthCampaignDTO }, string>({
      query: (id) => ({ url: `/api/growth/campaigns/${id}/start-research`, method: "POST" }),
      invalidatesTags: (_r, _e, id) => [{ type: "GrowthCampaign", id }],
    }),
    enrollGrowthCampaignFromRules: builder.mutation<
      {
        inserted: number;
        skipped: number;
        prospectsMatched: number;
        withEmail: number;
        message: string;
      },
      string
    >({
      query: (id) => ({ url: `/api/growth/campaigns/${id}/enroll-from-rules`, method: "POST" }),
      invalidatesTags: (_r, _e, id) => [
        { type: "GrowthCampaign", id },
        { type: "GrowthCampaignRecipient", id },
      ],
    }),
    submitGrowthCampaignReview: builder.mutation<{ campaign: GrowthCampaignDTO }, string>({
      query: (id) => ({ url: `/api/growth/campaigns/${id}/submit-review`, method: "POST" }),
      invalidatesTags: (_r, _e, id) => [{ type: "GrowthCampaign", id }],
    }),
    approveGrowthCampaign: builder.mutation<{ campaign: GrowthCampaignDTO }, string>({
      query: (id) => ({ url: `/api/growth/campaigns/${id}/approve`, method: "POST" }),
      invalidatesTags: (_r, _e, id) => [{ type: "GrowthCampaign", id }],
    }),
    scheduleGrowthCampaign: builder.mutation<{ campaign: GrowthCampaignDTO }, { id: string; scheduledStartAt?: string }>({
      query: ({ id, scheduledStartAt }) => ({
        url: `/api/growth/campaigns/${id}/schedule`,
        method: "POST",
        body: scheduledStartAt ? { scheduledStartAt } : {},
      }),
      invalidatesTags: (_r, _e, { id }) => [{ type: "GrowthCampaign", id }],
    }),
    pauseGrowthCampaign: builder.mutation<{ campaign: GrowthCampaignDTO }, string>({
      query: (id) => ({ url: `/api/growth/campaigns/${id}/pause`, method: "POST" }),
      invalidatesTags: (_r, _e, id) => [{ type: "GrowthCampaign", id }],
    }),
    completeGrowthCampaign: builder.mutation<{ campaign: GrowthCampaignDTO }, string>({
      query: (id) => ({ url: `/api/growth/campaigns/${id}/complete`, method: "POST" }),
      invalidatesTags: (_r, _e, id) => [{ type: "GrowthCampaign", id }],
    }),
    cancelGrowthCampaign: builder.mutation<{ campaign: GrowthCampaignDTO }, string>({
      query: (id) => ({ url: `/api/growth/campaigns/${id}/cancel`, method: "POST" }),
      invalidatesTags: (_r, _e, id) => [
        { type: "GrowthCampaign", id },
        { type: "GrowthCampaignRecipient", id },
        "GrowthOutbound",
      ],
    }),
    runGrowthCampaign: builder.mutation<GrowthCampaignRunDTO, { id: string; limit?: number }>({
      query: ({ id, limit }) => ({ url: `/api/growth/campaigns/${id}/run`, method: "POST", body: limit ? { limit } : {} }),
      invalidatesTags: (_r, _e, { id }) => [
        { type: "GrowthCampaign", id },
        { type: "GrowthCampaignRecipient", id },
        "GrowthOutbound",
      ],
    }),
    growthOutboundLog: builder.query<GrowthOutboundMessageDTO[], { id: string; status?: GrowthOutboundStatus; limit?: number; offset?: number }>({
      query: ({ id, ...params }) => ({ url: `/api/growth/campaigns/${id}/outbound`, params: params as Record<string, unknown> }),
      providesTags: ["GrowthOutbound"],
    }),
    growthCampaignPreview: builder.query<GrowthCampaignPreviewDTO, string>({
      query: (id) => `/api/growth/campaigns/${id}/preview`,
      providesTags: (_r, _e, id) => [{ type: "GrowthCampaign", id }],
    }),
  }),
});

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

export const {
  usePriceBookCategoriesQuery,
  useAddPriceBookCategoryMutation,
  usePriceBookItemsQuery,
  useAddPriceBookItemMutation,
  usePriceBookObservationsQuery,
  useAddPriceBookObservationMutation,
  useConfirmPriceObservationMutation,
  usePriceBookRatesQuery,
  useAddPriceBookRateMutation,
  useLogJobPurchaseMutation,
  useImportHistoricalPricesMutation,
  useQuoteProposalsQuery,
  useQuoteProposalQuery,
  useApproveQuoteProposalMutation,
  useRejectQuoteProposalMutation,
  useCopilotSuggestionsQuery,
  useDecideCopilotSuggestionMutation,
  useRejectCopilotSuggestionMutation,
  useDraftJobsQuery,
  useDraftJobQuery,
  useApproveDraftJobMutation,
  useRejectDraftJobMutation,
  useJobsQuery,
  useJobQuery,
  usePatchJobMutation,
  useCreateJobMutation,
  useImportJobsMutation,
  useJobLineItemsQuery,
  useAddJobLineItemMutation,
  useUpdateJobLineItemMutation,
  useDeleteJobLineItemMutation,
  useJobPhotosQuery,
  useJobVoiceNotesQuery,
  useMarkJobVoiceNotesDeliveredMutation,
  useMarkVoiceNoteReadMutation,
  useUploadJobPhotoMutation,
  useCustomersQuery,
  useCustomerQuery,
  useCreateCustomerMutation,
  useImportCustomersMutation,
  usePatchCustomerMutation,
  useActivitiesQuery,
  useAppointmentsQuery,
  useAssignAppointmentMutation,
  useCreateAppointmentMutation,
  useInvoicesQuery,
  useInvoiceQuery,
  useCreateInvoiceMutation,
  useUpdateInvoiceStatusMutation,
  useAddInvoiceLineMutation,
  useUpdateInvoiceLineMutation,
  useDeleteInvoiceLineMutation,
  useRecordPaymentMutation,
  useEstimatesQuery,
  useEstimateQuery,
  useCreateEstimateMutation,
  usePatchEstimateDetailsMutation,
  useAddEstimateOptionMutation,
  useCreateEstimateInvoiceMutation,
  useRenameEstimateOptionMutation,
  useSetEstimateOptionDiscountMutation,
  useAddEstimateOptionLineMutation,
  usePatchEstimateOptionLineMutation,
  useDeleteEstimateOptionLineMutation,
  useMarkEstimateSentMutation,
  useApproveEstimateOptionMutation,
  useDeclineEstimateMutation,
  useCopyApprovedEstimateToJobMutation,
  useAcceptEstimateMutation,
  useEquipmentQuery,
  useCreateEquipmentMutation,
  usePatchEquipmentMutation,
  useDeleteEquipmentMutation,
  useOrgQuery,
  usePatchOrgMutation,
  useUsersQuery,
  useGlobalSearchQuery,
  usePortalLinksQuery,
  useCreatePortalLinkMutation,
  useRevokePortalLinkMutation,
  useSendPortalLinkMutation,
  useDiagnosticSessionsQuery,
  useRepairBrainSearchQuery,
  useLazyRepairBrainSearchQuery,
  useRepairBrainModelsQuery,
  useRepairBrainModelProfileQuery,
  useRepairBrainProposalsQuery,
  useCreateProposalMutation,
  useVerifyProposalMutation,
  useCreateKnownFaultMutation,
  useCreateRepairProcedureMutation,
  useCreateModelPartMutation,
  useCreateTestPointMutation,
  usePatchRepairBrainModelMutation,
  useRepairBrainKnowledgeGapsQuery,
  useCreateRepairBrainModelMutation,
  useRepairBrainModelInsightsQuery,
  useRepairBrainOrgHealthQuery,
  useRateKnownFaultMutation,
  useRateRepairProcedureMutation,
  useRateModelPartMutation,
  usePatchKnownFaultMutation,
  usePatchRepairProcedureMutation,
  usePatchModelPartMutation,
  usePatchTestPointMutation,
  useImportRepairBrainMutation,
  useRepairBrainTrendingQuery,
  useRepairBrainSemanticSearchQuery,
  useLazyRepairBrainSemanticSearchQuery,
  useRepairBrainSuggestionsQuery,
  useDocumentsHubQuery,
  useWorkspaceCategoriesQuery,
  useWorkspaceCategoryQuery,
  useWorkspaceTaxonomyQuery,
  useWorkspaceSystemsQuery,
  useWorkspaceSubsystemsQuery,
  useWorkspaceComponentsQuery,
  useWorkspaceErrorCodesQuery,
  useWorkspaceSequencesQuery,
  useWorkspaceServiceModesQuery,
  useWorkspaceArticlesQuery,
  useWorkspaceEdgesQuery,
  useCreateWorkspaceCategoryMutation,
  useUpdateWorkspaceCategoryMutation,
  useDeleteWorkspaceCategoryMutation,
  usePutTemplateSectionsMutation,
  useCreateWorkspaceSystemMutation,
  useUpdateWorkspaceSystemMutation,
  useDeleteWorkspaceSystemMutation,
  useCreateWorkspaceSubsystemMutation,
  useUpdateWorkspaceSubsystemMutation,
  useDeleteWorkspaceSubsystemMutation,
  useCreateWorkspaceComponentMutation,
  useUpdateWorkspaceComponentMutation,
  useDeleteWorkspaceComponentMutation,
  useCreateWorkspaceConnectorMutation,
  useDeleteWorkspaceConnectorMutation,
  useCreateWorkspaceMeasurementPointMutation,
  useUpdateWorkspaceMeasurementPointMutation,
  useDeleteWorkspaceMeasurementPointMutation,
  useCreateWorkspaceErrorCodeMutation,
  useUpdateWorkspaceErrorCodeMutation,
  useDeleteWorkspaceErrorCodeMutation,
  useCreateWorkspaceSequenceMutation,
  useUpdateWorkspaceSequenceMutation,
  useDeleteWorkspaceSequenceMutation,
  useCreateWorkspaceArticleMutation,
  useUpdateWorkspaceArticleMutation,
  useDeleteWorkspaceArticleMutation,
  useCreateWorkspaceEdgeMutation,
  useDeleteWorkspaceEdgeMutation,
  useLazyGlobalSearchQuery,
  useNewsletterSubscribersQuery,
  useUpdateNewsletterSubscriberMutation,
  useContentItemsQuery,
  useContentItemQuery,
  useCreateContentItemMutation,
  usePatchContentItemMutation,
  useDeleteContentItemMutation,
  useSubmitContentReviewMutation,
  useApproveContentMutation,
  useRejectContentMutation,
  usePublishContentMutation,
  useScheduleContentMutation,
  useUnpublishContentMutation,
  useUpsertContentVariantMutation,
  useContentCategoriesQuery,
  useCreateContentCategoryMutation,
  useContentTagsQuery,
  useContentMediaQuery,
  useUploadContentMediaMutation,
  usePatchContentMediaMutation,
  useMediaGalleryQuery,
  useMediaFacetsQuery,
  useUploadGalleryMediaMutation,
  useBulkLabelContentMediaMutation,
  useContentPublicationsQuery,
  useRetryPublicationMutation,
  usePublicationAttemptsQuery,
  usePublishingConnectionsQuery,
  useOauthConnectionStartMutation,
  useOauthConnectionCallbackMutation,
  useDisconnectConnectionMutation,
  useValidateConnectionMutation,
  useSelectChannelPageMutation,
  useAiSettingsQuery,
  useCancelAiRunMutation,
  useRetryAiRunMutation,
  useUpdateAiSettingsMutation,
  useAiProvidersQuery,
  useSaveAiProviderMutation,
  useProbeAiProviderMutation,
  useAiHealthQuery,
  useAiRunsQuery,
  useAiRunQuery,
  useTriggerAiRunMutation,
  useAiUsageQuery,
  useAiReserveQuery,
  useFinanceDashboardQuery,
  useJobCostingQuery,
  useExpenseCategoriesQuery,
  useCreateExpenseCategoryMutation,
  usePatchExpenseCategoryMutation,
  useDeleteExpenseCategoryMutation,
  useCostCentersQuery,
  useCreateCostCenterMutation,
  usePatchCostCenterMutation,
  useDeleteCostCenterMutation,
  useSeedFinanceSetupMutation,
  useExpensesQuery,
  useExpenseQuery,
  useCreateExpenseMutation,
  usePatchExpenseMutation,
  useExpenseTransitionMutation,
  useDeleteExpenseMutation,
  useUploadExpenseReceiptMutation,
  useDeleteExpenseReceiptsMutation,
  useSupplierBillsQuery,
  useSupplierBillQuery,
  useCreateSupplierBillMutation,
  usePatchSupplierBillMutation,
  useBillTransitionMutation,
  useDeleteSupplierBillMutation,
  useAddBillPaymentMutation,
  useDeleteBillPaymentMutation,
  useRecurringBillsQuery,
  useCreateRecurringBillMutation,
  usePatchRecurringBillMutation,
  useDeleteRecurringBillMutation,
  useGenerateRecurringBillMutation,
  useCashAdvancesQuery,
  useCashAdvanceQuery,
  useCreateCashAdvanceMutation,
  usePatchCashAdvanceMutation,
  useAdvanceTransitionMutation,
  useSettleAdvanceMutation,
  useDeleteCashAdvanceMutation,
  useReimbursementsQuery,
  useReimbursementQuery,
  useCreateReimbursementMutation,
  usePatchReimbursementMutation,
  useReimbursementTransitionMutation,
  useUploadReimbursementReceiptMutation,
  useDeleteReimbursementMutation,
  usePettyCashFundsQuery,
  usePettyCashTransactionsQuery,
  useCreatePettyCashFundMutation,
  usePatchPettyCashFundMutation,
  usePettyCashOperateMutation,
  useBudgetsQuery,
  useCreateBudgetMutation,
  usePatchBudgetMutation,
  useDeleteBudgetMutation,
  useFinanceReportQuery,
  useBillingInvoicesQuery,
  useBillingInvoiceQuery,
  useBillingEstimatesQuery,
  useComebacksQuery,
  useComebackQuery,
  useComebackAnalyticsQuery,
  useComebackTechnicianMetricsQuery,
  useJobComebacksQuery,
  useCreateComebackMutation,
  useCreateComebackFromJobMutation,
  usePatchComebackMutation,
  useComebackTriageMutation,
  useComebackScheduleJobMutation,
  useComebackClassifyMutation,
  useComebackResolveMutation,
  useComebackTransitionMutation,
  useComebackAddCostMutation,
  useComebackAddEvidenceMutation,
  useComebackAddCorrectiveActionMutation,
  useComebackAddCommunicationMutation,
  useComebackKnowledgeProposalMutation,
  useGrowthProspectsQuery,
  useGrowthProspectQuery,
  useGrowthDuplicateCheckQuery,
  useCreateGrowthProspectMutation,
  useUpdateGrowthProspectMutation,
  useAddGrowthContactMutation,
  useMergeGrowthProspectMutation,
  useGrowthSendersQuery,
  useCreateGrowthSenderMutation,
  useUpdateGrowthSenderMutation,
  useVerifyGrowthSenderMutation,
  useApproveGrowthSenderColdMutation,
  useRevokeGrowthSenderColdMutation,
  useGrowthSuppressionsQuery,
  useGrowthCampaignsQuery,
  useGrowthCampaignQuery,
  useCreateGrowthCampaignMutation,
  useUpdateGrowthCampaignMutation,
  useSaveGrowthCampaignStepMutation,
  useAddGrowthCampaignRecipientsMutation,
  useGrowthCampaignRecipientsQuery,
  useStopGrowthRecipientMutation,
  useSubmitGrowthCampaignReviewMutation,
  useApproveGrowthCampaignMutation,
  useScheduleGrowthCampaignMutation,
  usePauseGrowthCampaignMutation,
  useCompleteGrowthCampaignMutation,
  useCancelGrowthCampaignMutation,
  useRunGrowthCampaignMutation,
  useGrowthOutboundLogQuery,
  useCreateGrowthSuppressionMutation,
  useGrowthIntelligenceOverviewQuery,
  useGrowthKnowledgeFactsQuery,
  useIngestGrowthWebsiteMutation,
  useReviewGrowthKnowledgeFactMutation,
  useGrowthCompetitorsQuery,
  useReviewGrowthCompetitorMutation,
  useGrowthSectorsQuery,
  useGrowthAutopilotSettingsQuery,
  useUpdateGrowthAutopilotSettingsMutation,
  usePauseGrowthAutopilotMutation,
  useResumeGrowthAutopilotMutation,
  useRunGrowthAutopilotCycleMutation,
  useSimulateGrowthAutopilotMutation,
  useGrowthAutopilotDecisionsQuery,
  useGrowthProspectSearchQuery,
  useRejectGrowthProspectMutation,
  useImportGrowthProspectsCsvMutation,
  useRunGrowthDiscoveryMutation,
  useGrowthAnalyticsFunnelQuery,
  useGrowthSenderHealthQuery,
  useGrowthCampaignPreviewQuery,
  useGrowthInboxThreadsQuery,
  useGrowthInboxMessagesQuery,
  useGrowthConversationsSearchQuery,
  useGrowthInboxThreadNotesQuery,
  useAddGrowthInboxThreadNoteMutation,
  usePatchGrowthInboxThreadMutation,
  useSendGrowthThreadReplyMutation,
  useStartGrowthCampaignResearchMutation,
  useEnrollGrowthCampaignFromRulesMutation,
  useGrowthOpportunitiesQuery,
  useGrowthMeetingsQuery,
  useGrowthAnalyticsOverviewQuery,
  usePreviewExpleeImportQuery,
  useRunExpleeImportMutation,
  useDeleteGrowthSuppressionMutation,
} = apiSlice;

/** Extract a readable message from an RTK Query / fetchBaseQuery error. */
export function explainRtkError(err: unknown, fallback = "Request failed"): string {
  if (!err || typeof err !== "object") return fallback;
  const e = err as { status?: unknown; data?: unknown; error?: unknown };
  const data = e.data as { error?: unknown; message?: unknown } | undefined;
  if (typeof data?.error === "string" && data.error) return data.error;
  if (typeof data?.message === "string" && data.message) return data.message;
  if (typeof e.error === "string" && e.error) return e.error;
  if (typeof e.status === "number") return `Request failed (HTTP ${e.status})`;
  return fallback;
}