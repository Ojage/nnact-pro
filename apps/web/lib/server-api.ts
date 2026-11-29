import "server-only";

import { cookies } from "next/headers";
import type { ActivityDTO, CustomerDTO, JobDTO } from "@nnact/shared";
import type {
  CoverageResponse,
  DiagnosticOverview,
  DiagnosticSessionDetail,
  DiagnosticSessionListItem,
} from "@/lib/diagnostics-api";

const BASE = process.env.INTERNAL_API_URL ?? process.env.NEXT_PUBLIC_API_URL ?? "http://localhost:3003";

interface Appointment {
  id: string;
  jobId: string;
  technicianId: string | null;
  startsAt: string;
  endsAt: string;
}

interface Invoice {
  id: string;
  jobId: string;
  number: string;
  status: "draft" | "sent" | "paid" | "void";
  total: number;
  dueAt?: string | null;
  createdAt?: string;
}

interface LineItem {
  id: string;
  jobId: string;
  description: string;
  quantity: number;
  unitPrice: number;
  unitCost: number;
  createdAt: string;
}

export class ServerApiError extends Error {
  constructor(public status: number, body: string) {
    super(`${status}: ${body}`);
    this.name = "ServerApiError";
  }
}

function withBranch(path: string, branch?: string | null): string {
  if (!branch) return path;
  const url = new URL(path, BASE);
  if (/^\/api\/(auth|health|portal|push-tokens|firebase|webhooks\/stripe)(?:\/|$|\?)/.test(`${url.pathname}${url.search}`)) {
    return path;
  }
  url.searchParams.set("branch", branch);
  return `${url.pathname}${url.search}${url.hash}`;
}

export async function serverRequest<T>(path: string, init?: RequestInit & { branch?: string | null }): Promise<T> {
  const cookieStore = await cookies();
  const cookieHeader = cookieStore.toString();
  const { branch, ...requestInit } = init ?? {};
  const headers: Record<string, string> = {
    ...(requestInit.headers as Record<string, string> | undefined),
    ...(cookieHeader ? { cookie: cookieHeader } : {}),
  };

  const response = await fetch(`${BASE}${withBranch(path, branch)}`, {
    ...requestInit,
    headers: { "content-type": "application/json", ...headers },
    cache: "no-store",
  });
  if (!response.ok) {
    const body = await response.text().catch(() => "");
    throw new ServerApiError(response.status, body || response.statusText);
  }
  const text = await response.text();
  return text ? (JSON.parse(text) as T) : (undefined as T);
}

export const serverApi = {
  jobs: (branch?: string | null) => serverRequest<JobDTO[]>("/api/jobs", { branch }),
  job: (id: string, branch?: string | null) => serverRequest<JobDTO>(`/api/jobs/${id}`, { branch }),
  customers: (branch?: string | null) => serverRequest<CustomerDTO[]>("/api/customers", { branch }),
  appointments: (branch?: string | null) => serverRequest<Appointment[]>("/api/appointments", { branch }),
  invoices: (branch?: string | null) => serverRequest<Invoice[]>("/api/invoices", { branch }),
  activities: (query?: { jobId?: string; customerId?: string }, branch?: string | null) => {
    const params = new URLSearchParams();
    if (query?.jobId) params.set("jobId", query.jobId);
    if (query?.customerId) params.set("customerId", query.customerId);
    const suffix = params.toString() ? `?${params}` : "";
    return serverRequest<ActivityDTO[]>(`/api/activities${suffix}`, { branch });
  },
  lineItems: (jobId: string, branch?: string | null) => serverRequest<LineItem[]>(`/api/jobs/${jobId}/line-items`, { branch }),
  diagnosticSessions: (query?: { jobId?: string; equipmentId?: string; status?: string }, branch?: string | null) => {
    const params = new URLSearchParams();
    if (query?.jobId) params.set("jobId", query.jobId);
    if (query?.equipmentId) params.set("equipmentId", query.equipmentId);
    if (query?.status) params.set("status", query.status);
    const suffix = params.toString() ? `?${params}` : "";
    return serverRequest<DiagnosticSessionListItem[]>(`/api/diagnostics/sessions${suffix}`, { branch });
  },
  diagnosticSession: (id: string, branch?: string | null) =>
    serverRequest<DiagnosticSessionDetail>(`/api/diagnostics/sessions/${id}`, { branch }),
  diagnosticsOverview: (branch?: string | null) => serverRequest<DiagnosticOverview>("/api/diagnostics/overview", { branch }),
  diagnosticsCoverage: (branch?: string | null) => serverRequest<CoverageResponse>("/api/diagnostics/coverage", { branch }),
  diagnosticsSessions: (query?: { jobId?: string; equipmentId?: string; status?: string }, branch?: string | null) => {
    const params = new URLSearchParams();
    if (query?.jobId) params.set("jobId", query.jobId);
    if (query?.equipmentId) params.set("equipmentId", query.equipmentId);
    if (query?.status) params.set("status", query.status);
    const suffix = params.toString() ? `?${params}` : "";
    return serverRequest<DiagnosticSessionListItem[]>(`/api/diagnostics/sessions${suffix}`, { branch });
  },
};
