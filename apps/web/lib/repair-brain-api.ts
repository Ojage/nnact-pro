import { appendBranchToPath, getActiveBranchFromLocation } from "@/lib/branch-query";
import { loadingStore } from "@/lib/loadingStore";
import type { EquipmentModel, EquipmentTimeline, JobRepairBrainContext, KnownFault, ModelProfile, ProposalDraft, RepairBrainSearchResults, SuggestedFault } from "./repair-brain-api.types";
export type { EquipmentModel, EquipmentTimeline, JobRepairBrainContext, KnownFault, ModelInsights, ModelPart, ModelProfile, OrgRepairBrainHealth, ProposalDraft, RepairBrainSearchResults, RepairProcedure, SemanticSearchResult, SuggestedFault, TestPoint, TrendingKnowledge } from "./repair-brain-api.types";

const BASE = process.env.NEXT_PUBLIC_API_URL ?? "http://localhost:3003";

async function rbRequest<T>(path: string, init?: RequestInit): Promise<T> {
  loadingStore.begin();
  try {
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
  } finally {
    loadingStore.end();
  }
}

export const repairBrainApi = {
  search: (q: string) => rbRequest<RepairBrainSearchResults>(`/api/repair-brain/search?q=${encodeURIComponent(q)}`),

  listModels: () => rbRequest<EquipmentModel[]>("/api/repair-brain/models"),

  getModel: (id: string) => rbRequest<EquipmentModel>(`/api/repair-brain/models/${id}`),

  getModelProfile: (id: string) => rbRequest<ModelProfile>(`/api/repair-brain/models/${id}/profile`),

  createModel: (body: Record<string, unknown>) =>
    rbRequest<{ model: EquipmentModel; created: boolean }>("/api/repair-brain/models", {
      method: "POST",
      body: JSON.stringify(body),
    }),

  createFault: (body: Record<string, unknown>) =>
    rbRequest<{ fault: KnownFault; similarExisting: KnownFault[] }>("/api/repair-brain/faults", {
      method: "POST",
      body: JSON.stringify(body),
    }),

  createOutcome: (body: Record<string, unknown>) =>
    rbRequest<Record<string, unknown>>("/api/repair-brain/outcomes", {
      method: "POST",
      body: JSON.stringify(body),
    }),

  createProposal: (body: Record<string, unknown>) =>
    rbRequest<Record<string, unknown>>("/api/repair-brain/proposals", {
      method: "POST",
      body: JSON.stringify(body),
    }),

  getEquipmentTimeline: (equipmentId: string) =>
    rbRequest<EquipmentTimeline>(`/api/repair-brain/instances/${equipmentId}/timeline`),

  listProposals: (status?: string) =>
    rbRequest<Array<Record<string, unknown>>>(
      `/api/repair-brain/proposals${status ? `?status=${status}` : ""}`,
    ),

  verifyProposal: (id: string) =>
    rbRequest<Record<string, unknown>>(`/api/repair-brain/proposals/${id}/verify`, { method: "POST" }),

  getJobContext: (jobId: string) =>
    rbRequest<JobRepairBrainContext>(`/api/repair-brain/jobs/${jobId}/context`),

  suggestFaults: (equipmentModelId: string, symptomLabels: string[]) =>
    rbRequest<SuggestedFault[]>(
      `/api/repair-brain/faults/suggest?equipmentModelId=${equipmentModelId}&symptoms=${encodeURIComponent(symptomLabels.join("|"))}`,
    ),

  getFaultWorkflows: (faultId: string) =>
    rbRequest<Array<{ id: string; name: string }>>(`/api/repair-brain/faults/${faultId}/workflows`),

  getProposalDraft: (jobId: string) =>
    rbRequest<ProposalDraft>(`/api/repair-brain/jobs/${jobId}/proposal-draft`),

  linkEquipmentModel: (equipmentId: string) =>
    rbRequest<{ equipment: Record<string, unknown>; model: EquipmentModel | null; created: boolean }>(
      `/api/repair-brain/equipment/${equipmentId}/link-model`,
      { method: "POST" },
    ),

  createMeasurement: (body: Record<string, unknown>) =>
    rbRequest<Record<string, unknown>>("/api/repair-brain/measurements", {
      method: "POST",
      body: JSON.stringify(body),
    }),

  createSymptom: (label: string) =>
    rbRequest<{ id: string; label: string }>("/api/repair-brain/symptoms", {
      method: "POST",
      body: JSON.stringify({ label }),
    }),
};

;
