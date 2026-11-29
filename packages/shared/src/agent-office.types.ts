import type { AGENT_HEARTBEAT_STATUSES, AGENT_LOG_LEVELS, AGENT_OFFICE_ALERT_KINDS, AGENT_OFFICE_STATUSES, AGENT_RUN_STATES, agentApprovalCountsSchema, agentApprovalDeskSchema, agentConfigSchema, agentControlActionSchema, agentControlEventSchema, agentCurrentTaskSchema, agentDetailSchema, agentLogLineSchema, agentMetricsSchema, agentOfficeAlertSchema, agentOfficeEventSchema, agentOfficeOverviewSchema, agentRoomSchema, agentRunDetailSchema, agentRunStepSchema, agentRunSummarySchema, agentRunsPageSchema } from "./agent-office.js";
import type { z } from "zod";

export type AgentOfficeStatus = (typeof AGENT_OFFICE_STATUSES)[number];

export type AgentHeartbeatStatus = (typeof AGENT_HEARTBEAT_STATUSES)[number];

export type AgentCurrentTask = z.infer<typeof agentCurrentTaskSchema>;

export type AgentRoomDTO = z.infer<typeof agentRoomSchema>;

export type AgentApprovalDeskDTO = z.infer<typeof agentApprovalDeskSchema>;

export type AgentOfficeAlertKind = (typeof AGENT_OFFICE_ALERT_KINDS)[number];

export type AgentOfficeAlert = z.infer<typeof agentOfficeAlertSchema>;

export type AgentOfficeOverviewDTO = z.infer<typeof agentOfficeOverviewSchema>;

export type AgentRunState = (typeof AGENT_RUN_STATES)[number];

export type AgentRunStepDTO = z.infer<typeof agentRunStepSchema>;

export type AgentLogLevel = (typeof AGENT_LOG_LEVELS)[number];

export type AgentLogLineDTO = z.infer<typeof agentLogLineSchema>;

export type AgentRunSummaryDTO = z.infer<typeof agentRunSummarySchema>;

export type AgentRunsPageDTO = z.infer<typeof agentRunsPageSchema>;

export type AgentRunDetailDTO = z.infer<typeof agentRunDetailSchema>;

export type AgentApprovalCounts = z.infer<typeof agentApprovalCountsSchema>;

export type AgentMetricsDTO = z.infer<typeof agentMetricsSchema>;

export type AgentConfigDTO = z.infer<typeof agentConfigSchema>;

export type AgentControlEventDTO = z.infer<typeof agentControlEventSchema>;

export type AgentDetailDTO = z.infer<typeof agentDetailSchema>;

export type AgentControlActionInput = z.infer<typeof agentControlActionSchema>;

export type AgentOfficeEvent = z.infer<typeof agentOfficeEventSchema>;

export interface AgentStatusInput {
  enabled: boolean;
  heartbeat: { status: AgentHeartbeatStatus; lastSeenAt: string | Date } | null;
  now: number | Date;
  offlineAfterMs?: number;
}
