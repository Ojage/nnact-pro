import type { StoredStaffSession } from "./auth-storage";
import { staffFetch } from "./auth-api";
import { getApiUrl } from "./env";
import { apiErrorMessage } from "@nnact/shared";
import type { DiagnosticMeasurement, DiagnosticSession, DiagnosticSessionDetail, DiagnosticWorkflow, EquipmentRow, JobPhoto, MeasurementResult, RepairBrainModel, RepairBrainModelProfile, RepairBrainSearchResults } from "./field-api.types";
export type { DiagnosticMeasurement, DiagnosticSession, DiagnosticSessionDetail, DiagnosticSessionStatus, DiagnosticStep, DiagnosticWorkflow, EquipmentRow, JobPhoto, MeasurementResult, RepairBrainFault, RepairBrainModel, RepairBrainModelProfile, RepairBrainSearchResults } from "./field-api.types";

export async function fetchDiagnosticSession(session: StoredStaffSession, sessionId: string) {
  return staffFetch<DiagnosticSessionDetail>(session, `/api/diagnostics/sessions/${sessionId}`);
}

export async function createDiagnosticSession(
  session: StoredStaffSession,
  body: {
    jobId: string;
    equipmentId: string;
    workflowId?: string;
    customerComplaint?: string;
    technicianObservation?: string;
  },
) {
  return staffFetch<DiagnosticSession>(session, "/api/diagnostics/sessions", {
    method: "POST",
    body: JSON.stringify(body),
  });
}

export async function patchDiagnosticSession(
  session: StoredStaffSession,
  sessionId: string,
  body: Partial<DiagnosticSession>,
) {
  return staffFetch<DiagnosticSession>(session, `/api/diagnostics/sessions/${sessionId}`, {
    method: "PATCH",
    body: JSON.stringify(body),
  });
}

export async function recordMeasurement(
  session: StoredStaffSession,
  sessionId: string,
  body: {
    stepId: string;
    valueText?: string;
    unit?: string;
    result: MeasurementResult;
    note?: string;
    unableReason?: string;
    photoId?: string;
  },
) {
  return staffFetch<DiagnosticMeasurement>(session, `/api/diagnostics/sessions/${sessionId}/measurements`, {
    method: "POST",
    body: JSON.stringify(body),
  });
}

export async function listWorkflows(session: StoredStaffSession) {
  return staffFetch<DiagnosticWorkflow[]>(session, "/api/diagnostics/workflows");
}

export async function fetchJobEquipment(session: StoredStaffSession, jobId: string) {
  try {
    return await staffFetch<{ link: { jobId: string; equipmentId: string }; equipment: EquipmentRow }>(
      session,
      `/api/diagnostics/job-equipment/${jobId}`,
    );
  } catch {
    return null;
  }
}

export async function listCustomerEquipment(session: StoredStaffSession, customerId: string) {
  return staffFetch<EquipmentRow[]>(session, `/api/equipment?customerId=${customerId}`);
}

export async function listJobPhotos(session: StoredStaffSession, jobId: string) {
  return staffFetch<JobPhoto[]>(session, `/api/photos/job/${jobId}`);
}

export async function uploadJobPhoto(session: StoredStaffSession, jobId: string, localUri: string) {
  const formData = new FormData();
  const name = localUri.split("/").pop() ?? "field-photo.jpg";
  formData.append("file", {
    uri: localUri,
    name,
    type: "image/jpeg",
  } as unknown as Blob);

  const response = await fetch(`${getApiUrl()}/api/photos/upload/${jobId}`, {
    method: "POST",
    headers: { authorization: `Bearer ${session.accessToken}` },
    body: formData,
  });
  if (response.status === 401) throw new Error("session_expired");
  if (!response.ok) {
    const body = await response.text().catch(() => "");
    throw new Error(apiErrorMessage(response.status, body));
  }
  return response.json() as Promise<JobPhoto>;
}

export async function fetchUnreadNotificationCount(session: StoredStaffSession) {
  return staffFetch<{ count: number }>(session, "/api/notifications/unread-count");
}

export function jobPhotoFileUrl(photoId: string, accessToken?: string | null) {
  const base = `${getApiUrl()}/api/photos/${photoId}/file`;
  return accessToken ? `${base}?token=${encodeURIComponent(accessToken)}` : base;
}

export function voiceNoteFileUrl(noteId: string, accessToken?: string | null) {
  const base = `${getApiUrl()}/api/voice-notes/${noteId}/file`;
  return accessToken ? `${base}?token=${encodeURIComponent(accessToken)}` : base;
}

export async function listJobVoiceNotes(session: StoredStaffSession, jobId: string) {
  return staffFetch<import("@nnact/shared").JobVoiceNoteDTO[]>(
    session,
    `/api/jobs/${jobId}/voice-notes`,
  );
}

export async function searchRepairBrain(session: StoredStaffSession, query: string) {
  return staffFetch<RepairBrainSearchResults>(
    session,
    `/api/repair-brain/search?q=${encodeURIComponent(query)}`,
  );
}

export async function listRepairBrainModels(session: StoredStaffSession) {
  return staffFetch<RepairBrainModel[]>(session, "/api/repair-brain/models");
}

export async function getRepairBrainModelProfile(session: StoredStaffSession, modelId: string) {
  return staffFetch<RepairBrainModelProfile>(session, `/api/repair-brain/models/${modelId}/profile`);
}

export async function submitRepairBrainProposal(
  session: StoredStaffSession,
  body: { proposalType: string; title: string; payload?: Record<string, unknown>; equipmentModelId?: string },
) {
  return staffFetch<Record<string, unknown>>(session, "/api/repair-brain/proposals", {
    method: "POST",
    body: JSON.stringify(body),
  });
}

export async function linkEquipmentToModel(session: StoredStaffSession, equipmentId: string) {
  return staffFetch<{ equipment: Record<string, unknown>; model: RepairBrainModel | null; created: boolean }>(
    session,
    `/api/repair-brain/equipment/${equipmentId}/link-model`,
    { method: "POST" },
  );
}

export async function uploadVoiceNote(
  session: StoredStaffSession,
  jobId: string,
  localUri: string,
  durationMs: number,
) {
  const formData = new FormData();
  const name = localUri.split("/").pop() ?? "voice-note.m4a";
  formData.append("file", {
    uri: localUri,
    name,
    type: "audio/m4a",
  } as unknown as Blob);
  formData.append("durationMs", String(Math.round(durationMs)));

  const response = await fetch(`${getApiUrl()}/api/jobs/${jobId}/voice-notes`, {
    method: "POST",
    headers: { authorization: `Bearer ${session.accessToken}` },
    body: formData,
  });
  if (response.status === 401) throw new Error("session_expired");
  if (!response.ok) {
    const body = await response.text().catch(() => "");
    throw new Error(apiErrorMessage(response.status, body));
  }
  return response.json() as Promise<import("@nnact/shared").JobVoiceNoteDTO>;
}
