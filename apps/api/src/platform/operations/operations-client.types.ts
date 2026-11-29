import type { BackupRequest, ControllerStatus, MaintenanceEnterRequest, MaintenanceExitRequest, OperationList, OperationRecord, RestoreCommitRequest, RestoreProofRequest, RestoreValidateRequest, UpgradeRequest } from "@nnact/shared";

export interface OperationsClientOptions {
  baseUrl: string;
  secretFile: string;
  fetch?: typeof fetch;
  timeoutMs?: number;
}

export interface OperationsClient {
  status(): Promise<ControllerStatus>;
  listOperations(): Promise<OperationList>;
  getOperation(id: string): Promise<OperationRecord>;
  backup(body: BackupRequest, idempotencyKey: string): Promise<OperationRecord>;
  restoreProof(body: RestoreProofRequest, idempotencyKey: string): Promise<OperationRecord>;
  upgrade(body: UpgradeRequest, idempotencyKey: string): Promise<OperationRecord>;
  restoreValidate(body: RestoreValidateRequest, idempotencyKey: string): Promise<OperationRecord>;
  restoreCommit(body: RestoreCommitRequest, idempotencyKey: string): Promise<OperationRecord>;
  maintenanceEnter(body: MaintenanceEnterRequest, idempotencyKey: string): Promise<OperationRecord>;
  maintenanceExit(body: MaintenanceExitRequest, idempotencyKey: string): Promise<OperationRecord>;
}
