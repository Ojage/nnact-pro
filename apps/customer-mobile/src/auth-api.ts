import type {
  CustomerAppointmentDTO,
  CustomerAppointmentRequestDTO,
  CustomerAuthResponseDTO,
  CustomerCommunicationDTO,
  CustomerDashboardDTO,
  CustomerDocumentDTO,
  CustomerEquipmentDTO,
  CustomerEstimateDetailDTO,
  CustomerEstimateSummaryDTO,
  CustomerInvoiceDetailDTO,
  CustomerInvoiceSummaryDTO,
  CustomerJobDetailDTO,
  CustomerJobSummaryDTO,
  CustomerNotificationDTO,
  CustomerPortalProfileDTO,
  CustomerPreferencesDTO,
  CustomerPropertyDTO,
  CustomerReviewDTO,
  CustomerSearchResponseDTO,
  CustomerServicePlanDetailDTO,
  CustomerSupportRequestDTO,
  PortalSessionDTO,
} from "@nnact/shared";
import type { StoredCustomerSession } from "./auth-storage";
import { getApiUrl, getDefaultOrgId } from "./env";
import {
  apiFetch,
  isApiError,
  isOfflineError,
  stableIdempotencyKey,
  type ApiFetchOptions,
  type HttpMethod,
} from "./net/http";
import { enqueueSafeWrite } from "./net/outbox";

function apiBase() {
  return getApiUrl();
}

async function request<T>(path: string, init?: ApiFetchOptions): Promise<T> {
  return apiFetch<T>(path, init);
}

function authHeaders(accessToken: string) {
  return { authorization: `Bearer ${accessToken}` };
}

function normalizeBody(body: unknown): unknown {
  if (typeof body !== "string") return body;
  try {
    return JSON.parse(body);
  } catch {
    return body;
  }
}

export interface AuthedRequestOptions {
  idempotencyKey?: string;
  queueOffline?: boolean;
}

export function toStoredSession(payload: CustomerAuthResponseDTO): StoredCustomerSession {
  const activeOrgId = payload.orgs[0]?.orgId ?? (getDefaultOrgId() || null);
  return {
    accessToken: payload.accessToken,
    refreshToken: payload.refreshToken,
    user: payload.user,
    orgs: payload.orgs,
    activeOrgId: activeOrgId || null,
  };
}

export async function customerRegister(body: {
  name: string;
  email: string;
  password: string;
  phone?: string;
  orgId?: string;
}): Promise<StoredCustomerSession> {
  return toStoredSession(
    await request<CustomerAuthResponseDTO>("/api/customer-auth/register", {
      method: "POST",
      body: JSON.stringify({ ...body, orgId: body.orgId || getDefaultOrgId() || undefined }),
    }),
  );
}

export async function customerLogin(email: string, password: string): Promise<StoredCustomerSession> {
  return toStoredSession(await request<CustomerAuthResponseDTO>("/api/customer-auth/login", {
    method: "POST",
    body: JSON.stringify({ email, password }),
  }));
}

export async function customerLoginWithPhone(phone: string, password: string): Promise<StoredCustomerSession> {
  return toStoredSession(await request<CustomerAuthResponseDTO>("/api/customer-auth/login", {
    method: "POST",
    body: JSON.stringify({ phone, password }),
  }));
}

export interface OtpRequestResult {
  sent: boolean;
  devCode?: string;
  message?: string;
}

export async function customerRequestOtp(phone: string): Promise<OtpRequestResult> {
  return request<OtpRequestResult>("/api/customer-auth/otp/request", {
    method: "POST",
    body: JSON.stringify({ phone }),
  });
}

export async function customerVerifyOtp(phone: string, code: string): Promise<StoredCustomerSession> {
  return toStoredSession(await request<CustomerAuthResponseDTO>("/api/customer-auth/otp/verify", {
    method: "POST",
    body: JSON.stringify({ phone, code }),
  }));
}

export async function customerRequestPasswordReset(payload: { email?: string; phone?: string }): Promise<OtpRequestResult> {
  return request<OtpRequestResult>("/api/customer-auth/password-reset/request", {
    method: "POST",
    body: JSON.stringify(payload),
  });
}

export async function customerResetPassword(payload: {
  email?: string;
  phone?: string;
  code: string;
  newPassword: string;
}): Promise<StoredCustomerSession> {
  return toStoredSession(await request<CustomerAuthResponseDTO>("/api/customer-auth/password-reset/verify", {
    method: "POST",
    body: JSON.stringify(payload),
  }));
}

export async function customerRefresh(refreshToken: string): Promise<StoredCustomerSession> {
  return toStoredSession(await request<CustomerAuthResponseDTO>("/api/customer-auth/refresh", {
    method: "POST",
    body: JSON.stringify({ refreshToken }),
  }));
}

export async function customerLogout(refreshToken: string) {
  try {
    await request("/api/customer-auth/logout", {
      method: "POST",
      body: { refreshToken },
      timeoutMs: 4_000,
      retries: false,
    });
  } catch {
    return;
  }
}

export async function customerAuthedRequest<T>(
  session: StoredCustomerSession,
  path: string,
  init?: ApiFetchOptions,
  options: AuthedRequestOptions = {},
): Promise<T> {
  const headers = { ...authHeaders(session.accessToken), ...(init?.headers ?? {}) };
  try {
    return await apiFetch<T>(path, {
      ...init,
      headers,
      idempotencyKey: options.idempotencyKey ?? init?.idempotencyKey,
    });
  } catch (error) {
    if (isApiError(error) && error.status === 401) throw new Error("session_expired");
    if (options.queueOffline && isOfflineError(error)) {
      const method = (init?.method ?? "GET").toUpperCase() as HttpMethod;
      const idempotencyKey =
        options.idempotencyKey ??
        init?.idempotencyKey ??
        stableIdempotencyKey(session.user.id, session.activeOrgId ?? "", method, path, normalizeBody(init?.body));
      await enqueueSafeWrite({
        opId: stableIdempotencyKey("op", session.user.id, method, path, idempotencyKey),
        path,
        method,
        body: normalizeBody(init?.body),
        auth: true,
        idempotencyKey,
        baseUrl: apiBase(),
        replayable: true,
      });
    }
    throw error;
  }
}

export async function customerWorkspace(session: StoredCustomerSession, orgId: string) {
  return customerAuthedRequest<PortalSessionDTO>(session, `/api/customer-auth/orgs/${orgId}/workspace`);
}

export async function customerCheckout(session: StoredCustomerSession, orgId: string, invoiceId: string) {
  return customerAuthedRequest<{ url: string }>(
    session,
    `/api/customer-auth/orgs/${orgId}/checkout`,
    {
      method: "POST",
      body: { invoiceId },
      idempotencyKey: stableIdempotencyKey("checkout", session.user.id, orgId, invoiceId),
    },
    { idempotencyKey: stableIdempotencyKey("checkout", session.user.id, orgId, invoiceId) },
  );
}

export async function customerApproveEstimate(
  session: StoredCustomerSession,
  orgId: string,
  estimateId: string,
  body: { optionId: string; signatureName?: string },
) {
  const idempotencyKey = stableIdempotencyKey("approve", session.user.id, orgId, estimateId, body.optionId, body.signatureName ?? "");
  return customerAuthedRequest(
    session,
    `/api/customer-auth/orgs/${orgId}/estimates/${estimateId}/approve`,
    { method: "POST", body, idempotencyKey },
    { idempotencyKey },
  );
}

export async function customerDeclineEstimate(session: StoredCustomerSession, orgId: string, estimateId: string) {
  const idempotencyKey = stableIdempotencyKey("decline", session.user.id, orgId, estimateId);
  return customerAuthedRequest(
    session,
    `/api/customer-auth/orgs/${orgId}/estimates/${estimateId}/decline`,
    { method: "POST", body: {}, idempotencyKey },
    { idempotencyKey },
  );
}

export async function customerSearch(session: StoredCustomerSession, orgId: string, query: string) {
  const params = new URLSearchParams({ q: query });
  return customerAuthedRequest<CustomerSearchResponseDTO>(
    session,
    `/api/customer-auth/orgs/${orgId}/search?${params}`,
  );
}


function orgPath(orgId: string, suffix: string) {
  return `/api/customer-auth/orgs/${orgId}${suffix}`;
}

export function customerFileUrl(session: StoredCustomerSession, path: string) {
  const separator = path.includes("?") ? "&" : "?";
  return `${apiBase()}/api${path}${separator}access_token=${encodeURIComponent(session.accessToken)}`;
}

export const customerPortalApi = {
  dashboard: (session: StoredCustomerSession, orgId: string) =>
    customerAuthedRequest<CustomerDashboardDTO>(session, orgPath(orgId, "/dashboard")),
  profile: (session: StoredCustomerSession, orgId: string) =>
    customerAuthedRequest<CustomerPortalProfileDTO>(session, orgPath(orgId, "/profile")),
  updateProfile: (
    session: StoredCustomerSession,
    orgId: string,
    body: { name?: string; email?: string; phone?: string | null; company?: string | null; address?: string | null },
  ) =>
    customerAuthedRequest<CustomerPortalProfileDTO>(
      session,
      orgPath(orgId, "/profile"),
      { method: "PATCH", body },
      { queueOffline: true },
    ),
  changePassword: (session: StoredCustomerSession, orgId: string, body: { currentPassword: string; newPassword: string }) =>
    customerAuthedRequest<{ ok: boolean }>(session, orgPath(orgId, "/profile/password"), {
      method: "POST",
      body: JSON.stringify(body),
    }),
  appointments: (session: StoredCustomerSession, orgId: string) =>
    customerAuthedRequest<CustomerAppointmentDTO[]>(session, orgPath(orgId, "/appointments")),
  requestAppointment: (
    session: StoredCustomerSession,
    orgId: string,
    appointmentId: string,
    body: { type: "reschedule" | "cancel"; requestedStartsAt?: string; reason?: string },
  ) =>
    customerAuthedRequest<CustomerAppointmentRequestDTO>(session, orgPath(orgId, `/appointments/${appointmentId}/request`), {
      method: "POST",
      body: JSON.stringify(body),
    }),
  appointmentRequests: (session: StoredCustomerSession, orgId: string) =>
    customerAuthedRequest<CustomerAppointmentRequestDTO[]>(session, orgPath(orgId, "/appointment-requests")),
  estimates: (session: StoredCustomerSession, orgId: string) =>
    customerAuthedRequest<CustomerEstimateSummaryDTO[]>(session, orgPath(orgId, "/estimates")),
  estimate: (session: StoredCustomerSession, orgId: string, estimateId: string) =>
    customerAuthedRequest<CustomerEstimateDetailDTO>(session, orgPath(orgId, `/estimates/${estimateId}`)),
  invoices: (session: StoredCustomerSession, orgId: string) =>
    customerAuthedRequest<CustomerInvoiceSummaryDTO[]>(session, orgPath(orgId, "/invoices")),
  invoice: (session: StoredCustomerSession, orgId: string, invoiceId: string) =>
    customerAuthedRequest<CustomerInvoiceDetailDTO>(session, orgPath(orgId, `/invoices/${invoiceId}`)),
  documents: (session: StoredCustomerSession, orgId: string) =>
    customerAuthedRequest<CustomerDocumentDTO[]>(session, orgPath(orgId, "/documents")),
  jobs: (session: StoredCustomerSession, orgId: string) =>
    customerAuthedRequest<CustomerJobSummaryDTO[]>(session, orgPath(orgId, "/jobs")),
  job: (session: StoredCustomerSession, orgId: string, jobId: string) =>
    customerAuthedRequest<CustomerJobDetailDTO>(session, orgPath(orgId, `/jobs/${jobId}`)),
  equipment: (session: StoredCustomerSession, orgId: string) =>
    customerAuthedRequest<CustomerEquipmentDTO[]>(session, orgPath(orgId, "/equipment")),
  properties: (session: StoredCustomerSession, orgId: string) =>
    customerAuthedRequest<CustomerPropertyDTO[]>(session, orgPath(orgId, "/properties")),
  addProperty: (session: StoredCustomerSession, orgId: string, body: { address: string; lat?: string; lng?: string }) =>
    customerAuthedRequest<CustomerPropertyDTO>(session, orgPath(orgId, "/properties"), {
      method: "POST",
      body: JSON.stringify(body),
    }),
  deleteProperty: (session: StoredCustomerSession, orgId: string, propertyId: string) =>
    customerAuthedRequest<{ ok: boolean }>(session, orgPath(orgId, `/properties/${propertyId}`), { method: "DELETE" }),
  notifications: (session: StoredCustomerSession, orgId: string) =>
    customerAuthedRequest<CustomerNotificationDTO[]>(session, orgPath(orgId, "/notifications")),
  markNotificationsRead: (session: StoredCustomerSession, orgId: string, keys?: string[]) =>
    customerAuthedRequest<{ ok: boolean; read: number }>(
      session,
      orgPath(orgId, "/notifications/read"),
      { method: "POST", body: keys ? { keys } : {} },
      { queueOffline: true },
    ),
  reviews: (session: StoredCustomerSession, orgId: string) =>
    customerAuthedRequest<CustomerReviewDTO[]>(session, orgPath(orgId, "/reviews")),
  createReview: (session: StoredCustomerSession, orgId: string, body: { jobId: string; rating: number; comment?: string }) =>
    customerAuthedRequest<CustomerReviewDTO>(session, orgPath(orgId, "/reviews"), {
      method: "POST",
      body: JSON.stringify(body),
    }),
  support: (session: StoredCustomerSession, orgId: string) =>
    customerAuthedRequest<CustomerSupportRequestDTO[]>(session, orgPath(orgId, "/support")),
  createSupport: (
    session: StoredCustomerSession,
    orgId: string,
    body: { kind?: string; subject: string; message: string; jobId?: string },
  ) =>
    customerAuthedRequest<CustomerSupportRequestDTO>(session, orgPath(orgId, "/support"), {
      method: "POST",
      body: JSON.stringify(body),
    }),
  servicePlans: (session: StoredCustomerSession, orgId: string) =>
    customerAuthedRequest<CustomerServicePlanDetailDTO[]>(session, orgPath(orgId, "/service-plans")),
  servicePlan: (session: StoredCustomerSession, orgId: string, agreementId: string) =>
    customerAuthedRequest<CustomerServicePlanDetailDTO>(session, orgPath(orgId, `/service-plans/${agreementId}`)),
  requestRenewal: (session: StoredCustomerSession, orgId: string, agreementId: string) =>
    customerAuthedRequest<CustomerSupportRequestDTO>(session, orgPath(orgId, `/service-plans/${agreementId}/renewal`), {
      method: "POST",
      body: JSON.stringify({}),
    }),
  preferences: (session: StoredCustomerSession, orgId: string) =>
    customerAuthedRequest<CustomerPreferencesDTO>(session, orgPath(orgId, "/preferences")),
  updatePreferences: (session: StoredCustomerSession, orgId: string, body: Partial<CustomerPreferencesDTO>) =>
    customerAuthedRequest<CustomerPreferencesDTO>(
      session,
      orgPath(orgId, "/preferences"),
      { method: "PATCH", body },
      { queueOffline: true },
    ),
  communications: (session: StoredCustomerSession, orgId: string) =>
    customerAuthedRequest<CustomerCommunicationDTO[]>(session, orgPath(orgId, "/communications")),
};
