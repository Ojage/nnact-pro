import type { agentAuditLog, agentHeartbeats, agentLogLines, agentOfficeEvents, agentRunSteps } from "./agent-office.js";

export type AgentHeartbeat = typeof agentHeartbeats.$inferSelect;

export type AgentRunStep = typeof agentRunSteps.$inferSelect;

export type AgentLogLine = typeof agentLogLines.$inferSelect;

export type AgentOfficeEventRow = typeof agentOfficeEvents.$inferSelect;

export type AgentAuditEntry = typeof agentAuditLog.$inferSelect;
