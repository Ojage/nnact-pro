import type { SyncOpDTO, SyncResolvedScopeDTO } from "@nnact/shared";
import type { SyncActor } from "./executor.types.js";

/** A validated v2 op as the push use case receives it. */
export interface PushOp extends SyncOpDTO {
  deviceId?: string;
  businessDate?: string;
  hlc?: string;
  dependsOn?: string[];
  /** Field values the client saw at baseVersion; lets the server rebase safely. */
  baseValues?: Record<string, unknown>;
}

export interface PushContext {
  orgId: string;
  actor: SyncActor;
  deviceId: string | null;
  scope: SyncResolvedScopeDTO;
}
