import type { OPERATIONS_CONTRACT_VERSION, OPERATION_KINDS, OPERATION_STATES } from "./operations.js";

export type OperationKind = (typeof OPERATION_KINDS)[number];

export type OperationState = (typeof OPERATION_STATES)[number];

export interface ControllerStatus {
  contractVersion: typeof OPERATIONS_CONTRACT_VERSION;
  status: "ready";
  maintenance: boolean;
}

export interface OperationRecord {
  id: string;
  kind: OperationKind;
  state: OperationState;
  requestedAt: string;
  completedAt?: string;
  error?: string;
}

export interface OperationList {
  operations: OperationRecord[];
}

export interface BackupRequest {
  label?: string;
}

export interface RestoreProofRequest {
  backupId: string;
}

export interface UpgradeRequest {
  targetVersion: string;
}

export interface RestoreValidateRequest {
  backupId: string;
}

export interface RestoreCommitRequest {
  validationOperationId: string;
}

export interface MaintenanceEnterRequest {
  reason: string;
}

export type MaintenanceExitRequest = Record<string, never>;
