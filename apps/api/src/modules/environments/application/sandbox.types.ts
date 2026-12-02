import type { EnvironmentKind } from "@nnact/shared";

/** The person acting, resolved to their production membership. */
export interface EnvironmentActor {
  orgId: string;
  userId: string;
  role: string;
}

export interface SandboxStaffDTO {
  id: string;
  name: string;
  role: string;
  sandboxAccess: boolean;
}

export interface SandboxStatusDTO {
  enabled: boolean;
  provisioned: boolean;
  resetCount: number;
  lastResetAt: string | null;
  staff: SandboxStaffDTO[];
  records: { customers: number; jobs: number; invoices: number };
}

export interface EnvironmentChoiceDTO {
  current: EnvironmentKind;
  preferred: EnvironmentKind;
  sandboxAvailable: boolean;
}

export interface SandboxActivityDTO {
  at: string;
  action: string;
  targetType: string;
  targetId: string | null;
  details: Record<string, unknown>;
}

export type SandboxFailure = { ok: false; code: 400 | 403 | 404 | 409; error: string; errorCode: string };
