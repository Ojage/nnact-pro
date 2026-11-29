import type { AgentApprovalDeskDTO, AgentRoomDTO } from "@nnact/shared";

export interface OverviewBatch {
  agents: AgentRoomDTO[];
  approvals: AgentApprovalDeskDTO | null;
}
