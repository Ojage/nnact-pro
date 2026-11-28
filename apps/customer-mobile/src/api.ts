import type { PortalSessionDTO, PublicBookingConfigDTO, PublicBookingResultDTO } from "@nnact/shared";
import { apiFetch, stableIdempotencyKey, type ApiFetchOptions } from "./net/http";

async function request<T>(path: string, init?: ApiFetchOptions): Promise<T> {
  return apiFetch<T>(path, init);
}

export const customerApi = {
  bookingConfig: (orgId?: string) =>
    request<PublicBookingConfigDTO>(orgId ? `/api/public/${orgId}/booking` : "/api/public/default"),

  bookService: (
    orgId: string,
    body: {
      name: string;
      email?: string;
      phone?: string;
      title: string;
      description?: string;
      serviceCategory?: string;
      address?: string;
      preferredDate?: string;
      preferredTime?: string;
    },
    idempotencyKey?: string,
  ) =>
    request<PublicBookingResultDTO>(`/api/public/${orgId}/book`, {
      method: "POST",
      body,
      idempotencyKey,
      retries: Boolean(idempotencyKey),
    }),

  portalSession: (token: string) => request<PortalSessionDTO>(`/api/portal/${token}`),

  portalCheckout: (token: string, invoiceId: string) =>
    request<{ url: string }>(`/api/portal/${token}/checkout`, {
      method: "POST",
      body: { invoiceId },
      idempotencyKey: stableIdempotencyKey("checkout", token, invoiceId),
    }),

  portalApproveEstimate: (token: string, estimateId: string, body: { optionId: string; signatureName?: string }) =>
    request(`/api/portal/${token}/estimates/${estimateId}/approve`, {
      method: "POST",
      body,
      idempotencyKey: stableIdempotencyKey("approve", token, estimateId, body.optionId, body.signatureName ?? ""),
    }),

  portalDeclineEstimate: (token: string, estimateId: string) =>
    request(`/api/portal/${token}/estimates/${estimateId}/decline`, {
      method: "POST",
      body: {},
      idempotencyKey: stableIdempotencyKey("decline", token, estimateId),
    }),
};

/** Extract a portal bearer token from a pasted link or raw token string. */
export function parsePortalToken(input: string): string | null {
  const trimmed = input.trim();
  if (!trimmed) return null;
  if (trimmed.startsWith("pl_")) return trimmed;
  try {
    const url = new URL(trimmed);
    const parts = url.pathname.split("/").filter(Boolean);
    const token = parts[parts.length - 1];
    return token?.startsWith("pl_") ? token : null;
  } catch {
    return null;
  }
}
