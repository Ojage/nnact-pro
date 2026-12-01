import type { StaffAuthResponseDTO, StaffSearchResponseDTO } from "@nnact/shared";
import { appendBranchToPath } from "./branch-query";
import type { StoredStaffSession } from "./auth-storage";
import { getApiUrl } from "./env";
import { apiErrorFromResponse, resilientFetch } from "./net/resilience";
import type { MembershipOptionDTO, OrganizationChoiceDTO, OtpRequestResult } from "./auth-api.types";
export type { MembershipOptionDTO, OrganizationChoiceDTO, OtpRequestResult } from "./auth-api.types";

/** Thrown by sign-in when the person must choose an organization first. */
export class OrganizationChoiceRequired extends Error {
  readonly memberships: MembershipOptionDTO[];
  readonly selectionToken: string;

  constructor(choice: OrganizationChoiceDTO) {
    super("Choose an organization");
    this.name = "OrganizationChoiceRequired";
    this.memberships = choice.memberships;
    this.selectionToken = choice.selectionToken;
  }
}

function isOrganizationChoice(value: unknown): value is OrganizationChoiceDTO {
  return Boolean(value && typeof value === "object" && (value as { organizationRequired?: unknown }).organizationRequired === true);
}

/** A sign-in response becomes a session, or asks the person to pick an organization. */
async function sessionOrChoice(payload: unknown): Promise<StoredStaffSession> {
  if (isOrganizationChoice(payload)) throw new OrganizationChoiceRequired(payload);
  return toStoredSession(payload as StaffAuthResponseDTO & { orgId: string });
}

export async function staffSelectOrganization(selectionToken: string, membershipId: string): Promise<StoredStaffSession> {
  const payload = await request<unknown>("/api/auth/select-organization", {
    method: "POST",
    body: JSON.stringify({ selectionToken, membershipId }),
  });
  return await sessionOrChoice(payload);
}

const FETCH_TIMEOUT_MS = 12_000;

async function request<T>(path: string, init?: RequestInit): Promise<T> {
  const response = await resilientFetch(
    `${getApiUrl()}${path}`,
    {
      ...init,
      headers: {
        "Content-Type": "application/json",
        ...(init?.headers ?? {}),
      },
    },
    { timeoutMs: FETCH_TIMEOUT_MS },
  );
  if (!response.ok) throw await apiErrorFromResponse(response);
  return response.json() as Promise<T>;
}

export async function staffLogin(email: string, password: string): Promise<StoredStaffSession> {
  const payload = await request<unknown>("/api/auth/login", {
    method: "POST",
    body: JSON.stringify({ email, password }),
  });
  return await sessionOrChoice(payload);
}

export async function staffLoginWithPhone(phone: string, password: string): Promise<StoredStaffSession> {
  const payload = await request<unknown>("/api/auth/login", {
    method: "POST",
    body: JSON.stringify({ phone, password }),
  });
  return await sessionOrChoice(payload);
}

export async function staffRequestOtp(phone: string): Promise<OtpRequestResult> {
  return request<OtpRequestResult>("/api/auth/otp/request", {
    method: "POST",
    body: JSON.stringify({ phone }),
  });
}

export async function staffVerifyOtp(phone: string, code: string): Promise<StoredStaffSession> {
  const payload = await request<unknown>("/api/auth/otp/verify", {
    method: "POST",
    body: JSON.stringify({ phone, code }),
  });
  return await sessionOrChoice(payload);
}

export async function staffRequestPasswordReset(payload: { email?: string; phone?: string }): Promise<OtpRequestResult> {
  return request<OtpRequestResult>("/api/auth/password-reset/request", {
    method: "POST",
    body: JSON.stringify(payload),
  });
}

export async function staffResetPassword(payload: {
  email?: string;
  phone?: string;
  code: string;
  newPassword: string;
}): Promise<StoredStaffSession> {
  const result = await request<StaffAuthResponseDTO & { orgId: string }>("/api/auth/password-reset/verify", {
    method: "POST",
    body: JSON.stringify(payload),
  });
  return await toStoredSession(result);
}

export async function staffMe(accessToken: string): Promise<StaffAuthResponseDTO["user"]> {
  return request<StaffAuthResponseDTO["user"]>("/api/auth/me", {
    headers: { authorization: `Bearer ${accessToken}` },
  });
}

export async function staffChangePassword(
  session: StoredStaffSession,
  currentPassword: string,
  newPassword: string,
): Promise<StoredStaffSession> {
  const payload = await request<StaffAuthResponseDTO & { orgId: string }>("/api/auth/change-password", {
    method: "POST",
    headers: { authorization: `Bearer ${session.accessToken}` },
    body: JSON.stringify({ currentPassword, newPassword }),
  });
  return await toStoredSession(payload);
}

async function resolveBranchPublicId(accessToken: string): Promise<string | undefined> {
  try {
    const response = await resilientFetch(
      `${getApiUrl()}/api/branches/me`,
      {
        headers: {
          "Content-Type": "application/json",
          authorization: `Bearer ${accessToken}`,
        },
      },
      { timeoutMs: FETCH_TIMEOUT_MS },
    );
    if (!response.ok) return undefined;
    const body = (await response.json().catch(() => null)) as
      | { activeBranchId?: string | null; branches?: Array<{ id: string; isDefault?: boolean }> }
      | null;
    const branchId =
      body?.activeBranchId ??
      body?.branches?.find((b) => b.isDefault)?.id ??
      body?.branches?.[0]?.id;
    return typeof branchId === "string" && branchId ? branchId : undefined;
  } catch {
    return undefined;
  }
}

async function toStoredSession(payload: StaffAuthResponseDTO & { orgId: string }): Promise<StoredStaffSession> {
  const mustChangePassword = Boolean(payload.mustChangePassword ?? payload.user.mustChangePassword);
  const branchPublicId = await resolveBranchPublicId(payload.accessToken);
  return {
    accessToken: payload.accessToken,
    refreshToken: payload.refreshToken,
    user: { ...payload.user, mustChangePassword },
    orgId: payload.orgId,
    environment: (payload as { environment?: unknown }).environment === "sandbox" ? "sandbox" : "production",
    ...(branchPublicId ? { branchPublicId } : {}),
  };
}

export async function staffRefresh(refreshToken: string): Promise<StoredStaffSession> {
  const payload = await request<StaffAuthResponseDTO & { orgId: string }>("/api/auth/refresh", {
    method: "POST",
    body: JSON.stringify({ refreshToken }),
  });
  return await toStoredSession(payload);
}

export async function staffLogout(refreshToken: string) {
  const controller = new AbortController();
  const timeout = setTimeout(() => controller.abort(), 4000);
  try {
    await request("/api/auth/logout", {
      method: "POST",
      body: JSON.stringify({ refreshToken }),
      signal: controller.signal,
    });
  } catch {
    // Best-effort revoke — local session is already cleared.
  } finally {
    clearTimeout(timeout);
  }
}

function withSessionBranch(session: StoredStaffSession, path: string): string {
  return appendBranchToPath(path, session.branchPublicId, getApiUrl());
}

export async function staffFetch<T>(session: StoredStaffSession, path: string, init?: RequestInit): Promise<T> {
  const response = await resilientFetch(
    `${getApiUrl()}${withSessionBranch(session, path)}`,
    {
      ...init,
      headers: {
        "Content-Type": "application/json",
        authorization: `Bearer ${session.accessToken}`,
        ...(init?.headers ?? {}),
      },
    },
    { timeoutMs: FETCH_TIMEOUT_MS },
  );
  if (response.status === 401) throw new Error("session_expired");
  if (!response.ok) throw await apiErrorFromResponse(response);
  return response.json() as Promise<T>;
}

export async function staffFetchNoContent(session: StoredStaffSession, path: string, init?: RequestInit): Promise<void> {
  const response = await resilientFetch(
    `${getApiUrl()}${withSessionBranch(session, path)}`,
    {
      ...init,
      headers: {
        "Content-Type": "application/json",
        authorization: `Bearer ${session.accessToken}`,
        ...(init?.headers ?? {}),
      },
    },
    { timeoutMs: FETCH_TIMEOUT_MS },
  );
  if (response.status === 401) throw new Error("session_expired");
  if (!response.ok) throw await apiErrorFromResponse(response);
  await response.text().catch(() => "");
}

export async function staffSearch(session: StoredStaffSession, query: string) {
  const params = new URLSearchParams({ q: query });
  return staffFetch<StaffSearchResponseDTO>(session, `/api/search?${params}`);
}

export { getApiUrl };
