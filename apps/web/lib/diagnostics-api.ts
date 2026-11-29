import { appendBranchToPath, getActiveBranchFromLocation } from "@/lib/branch-query";
import type { CoverageResponse, DiagnosticMeasurement, DiagnosticMeta, DiagnosticOutput, DiagnosticOverview, DiagnosticSession, DiagnosticSessionDetail, DiagnosticSessionListItem, DiagnosticSessionStatus, DiagnosticStep, DiagnosticWorkflow, EquipmentSummary, ReadinessReport, TraceRoute } from "./diagnostics-api.types";
export type { CoverageCorrection, CoverageFamily, CoverageResponse, DiagnosticMeasurement, DiagnosticMeta, DiagnosticOutput, DiagnosticOverview, DiagnosticSession, DiagnosticSessionDetail, DiagnosticSessionListItem, DiagnosticSessionStatus, DiagnosticStep, DiagnosticStepTemplate, DiagnosticWorkflow, EquipmentSummary, JobSummary, MetaOption, ReadinessIssue, ReadinessReport, TraceRoute } from "./diagnostics-api.types";

const BASE = process.env.NEXT_PUBLIC_API_URL ?? "http://localhost:3003";

async function diagnosticRequest<T>(path: string, init?: RequestInit): Promise<T> {
  const headers: Record<string, string> = {
    ...(init?.headers as Record<string, string> | undefined),
  };

  const response = await fetch(`${BASE}${appendBranchToPath(path, getActiveBranchFromLocation(), BASE)}`, {
    ...init,
    credentials: "include",
    headers: { "content-type": "application/json", ...headers },
    cache: "no-store",
  });
  if (!response.ok) {
    const body = await response.text().catch(() => "");
    throw new Error(`${response.status}: ${body || response.statusText}`);
  }
  const text = await response.text();
  return text ? (JSON.parse(text) as T) : (undefined as T);
}

export const CUSTOM_VALUE = "__custom__";

export const diagnosticsApi = {
  meta: () => diagnosticRequest<DiagnosticMeta>("/api/diagnostics/meta"),
  overview: () => diagnosticRequest<DiagnosticOverview>("/api/diagnostics/overview"),
  coverage: () => diagnosticRequest<CoverageResponse>("/api/diagnostics/coverage"),
  workflows: () => diagnosticRequest<DiagnosticWorkflow[]>("/api/diagnostics/workflows"),
  workflow: (id: string) =>
    diagnosticRequest<{ workflow: DiagnosticWorkflow; steps: DiagnosticStep[] }>(
      `/api/diagnostics/workflows/${id}`,
    ),
  readiness: (workflowId: string) =>
    diagnosticRequest<ReadinessReport>(`/api/diagnostics/workflows/${workflowId}/readiness`),
  updateWorkflow: (id: string, body: Partial<{
    name: string;
    productType: string;
    productTypeLabel?: string;
    make?: string | null;
    modelFamily?: string | null;
    sourceRevision?: string | null;
    limitations?: string[];
    applicability?: { models?: string[]; excludedModels?: string[]; notes?: string[] };
  }>) =>
    diagnosticRequest<DiagnosticWorkflow>(`/api/diagnostics/workflows/${id}`, {
      method: "PATCH",
      body: JSON.stringify(body),
    }),
  createWorkflow: (body: {
    name: string;
    productType: string;
    make?: string;
    modelFamily?: string;
    sourceRevision?: string;
    supportStatus?: DiagnosticWorkflow["supportStatus"];
    lifecycleStatus?: string;
    applicability?: { models?: string[]; excludedModels?: string[]; notes?: string[] };
    limitations?: string[];
  }) =>
    diagnosticRequest<DiagnosticWorkflow>("/api/diagnostics/workflows", {
      method: "POST",
      body: JSON.stringify(body),
    }),
  addStep: (
    workflowId: string,
    body: {
      stepKey: string;
      publicLabel: string;
      sequence?: number;
      mode?: "field" | "guided" | "both";
      stepType?: "check" | "decision" | "reference" | "stop";
      purpose?: string;
      safetyState?: string;
      powerState?: string;
      operatingCondition?: string;
      meterMode?: string;
      point1Label?: string;
      point1Endpoint?: string;
      point2Label?: string;
      point2Endpoint?: string;
      connector?: string;
      pin?: string;
      wireColor?: string;
      expectedText?: string;
      unit?: string;
      passInterpretation?: string;
      failInterpretation?: string;
      branchRules?: Record<string, unknown>;
      sourceRefs?: Array<Record<string, unknown>>;
      accessibilityNote?: string;
      validationStatus?: string;
    },
  ) =>
    diagnosticRequest<DiagnosticStep>(`/api/diagnostics/workflows/${workflowId}/steps`, {
      method: "POST",
      body: JSON.stringify(body),
    }),
  updateStep: (
    id: string,
    body: Partial<{
      publicLabel: string;
      sequence: number;
      mode?: "field" | "guided" | "both";
      stepType?: "check" | "decision" | "reference" | "stop";
      purpose?: string;
      safetyState?: string;
      powerState?: string;
      operatingCondition?: string;
      meterMode?: string;
      point1Label?: string;
      point1Endpoint?: string;
      point2Label?: string;
      point2Endpoint?: string;
      connector?: string;
      pin?: string;
      wireColor?: string;
      expectedText?: string;
      unit?: string;
      passInterpretation?: string;
      failInterpretation?: string;
      branchRules?: Record<string, unknown>;
      sourceRefs?: Array<Record<string, unknown>>;
      accessibilityNote?: string;
      validationStatus?: string;
    }>,
  ) =>
    diagnosticRequest<DiagnosticStep>(`/api/diagnostics/steps/${id}`, {
      method: "PATCH",
      body: JSON.stringify(body),
    }),
  deleteStep: (id: string) =>
    diagnosticRequest<void>(`/api/diagnostics/steps/${id}`, { method: "DELETE" }),
  addRoute: (
    stepId: string,
    body: {
      label: string;
      routeKind: string;
      routeKindLabel?: string;
      endpoint1?: string;
      endpoint2?: string;
      segmentIds?: string[];
      continuityValid?: boolean;
      disconnectedIslands?: number;
      unintendedBranches?: number;
      visualAuditStatus?: string;
      validationNotes?: string;
    },
  ) =>
    diagnosticRequest<TraceRoute>(`/api/diagnostics/steps/${stepId}/routes`, {
      method: "POST",
      body: JSON.stringify(body),
    }),
  updateRoute: (
    stepId: string,
    routeId: string,
    body: Partial<{
      label: string;
      routeKind: string;
      routeKindLabel?: string;
      endpoint1?: string;
      endpoint2?: string;
      segmentIds?: string[];
      continuityValid?: boolean;
      disconnectedIslands?: number;
      unintendedBranches?: number;
      visualAuditStatus?: string;
      validationNotes?: string;
    }>,
  ) =>
    diagnosticRequest<TraceRoute>(`/api/diagnostics/steps/${stepId}/routes/${routeId}`, {
      method: "PATCH",
      body: JSON.stringify(body),
    }),
  deleteRoute: (stepId: string, routeId: string) =>
    diagnosticRequest<void>(`/api/diagnostics/steps/${stepId}/routes/${routeId}`, {
      method: "DELETE",
    }),
  publishWorkflow: (workflowId: string) =>
    diagnosticRequest<DiagnosticWorkflow>(`/api/diagnostics/workflows/${workflowId}/publish`, {
      method: "POST",
    }),
  sessions: (query?: { jobId?: string; equipmentId?: string; status?: string }) => {
    const params = new URLSearchParams();
    if (query?.jobId) params.set("jobId", query.jobId);
    if (query?.equipmentId) params.set("equipmentId", query.equipmentId);
    if (query?.status) params.set("status", query.status);
    const suffix = params.toString() ? `?${params}` : "";
    return diagnosticRequest<DiagnosticSessionListItem[]>(`/api/diagnostics/sessions${suffix}`);
  },
  session: (id: string) =>
    diagnosticRequest<DiagnosticSessionDetail>(`/api/diagnostics/sessions/${id}`),
  createSession: (body: {
    jobId: string;
    equipmentId: string;
    workflowId?: string;
    knownFaultId?: string;
    equipmentModelId?: string;
    customerComplaint?: string;
    technicianObservation?: string;
    errorCodes?: string[];
  }) =>
    diagnosticRequest<DiagnosticSession>("/api/diagnostics/sessions", {
      method: "POST",
      body: JSON.stringify(body),
    }),
  patchSession: (id: string, body: Partial<DiagnosticSession>) =>
    diagnosticRequest<DiagnosticSession>(`/api/diagnostics/sessions/${id}`, {
      method: "PATCH",
      body: JSON.stringify(body),
    }),
  completeSession: (
    id: string,
    body: {
      disposition: string;
      summary: string;
      status: "diagnosed" | "inconclusive" | "escalated" | "completed";
    },
  ) =>
    diagnosticRequest<DiagnosticOutput>(`/api/diagnostics/sessions/${id}/complete`, {
      method: "POST",
      body: JSON.stringify(body),
    }),
  output: (id: string) =>
    diagnosticRequest<DiagnosticOutput>(`/api/diagnostics/sessions/${id}/output`),
  estimateHandoff: (id: string) =>
    diagnosticRequest<{ estimate: { id: string; jobId: string }; created: boolean }>(
      `/api/diagnostics/sessions/${id}/estimate-handoff`,
      { method: "POST" },
    ),
  recordMeasurement: (
    sessionId: string,
    body: {
      stepId: string;
      valueText?: string;
      unit?: string;
      result: "pass" | "fail" | "within_range" | "out_of_range" | "unable" | "not_reproduced";
      note?: string;
      unableReason?: string;
    },
  ) =>
    diagnosticRequest<{ measurement: DiagnosticMeasurement; sessionStatus: DiagnosticSessionStatus }>(
      `/api/diagnostics/sessions/${sessionId}/measurements`,
      { method: "POST", body: JSON.stringify(body) },
    ),
  reportCorrection: (body: {
    workflowId: string;
    workflowVersion: number;
    sessionId?: string;
    stepId?: string;
    category: string;
    severity?: "low" | "medium" | "high" | "safety_critical";
    description: string;
  }) =>
    diagnosticRequest("/api/diagnostics/corrections", {
      method: "POST",
      body: JSON.stringify(body),
    }),
  linkJobEquipment: (jobId: string, equipmentId: string) =>
    diagnosticRequest<{ jobId: string; equipmentId: string }>("/api/diagnostics/job-equipment", {
      method: "POST",
      body: JSON.stringify({ jobId, equipmentId }),
    }),
  getJobEquipment: (jobId: string) =>
    diagnosticRequest<{ link: { jobId: string; equipmentId: string }; equipment: EquipmentSummary }>(
      `/api/diagnostics/job-equipment/${jobId}`,
    ),
};
