
import type { AgentLogSink, AgentRunLogEvent, AgentRunLogFields, AgentRunLogger } from "./logger.types.js";
export type { AgentLogSink, AgentRunLogEvent, AgentRunLogFields, AgentRunLogger, AgentRunOutcome } from "./logger.types.js";

function normalize(event: AgentRunLogEvent["event"], fields: AgentRunLogFields, clock: () => Date): AgentRunLogEvent {
  const level = event === "agent.run.finish" && fields.outcome !== "success" ? "warn" : "info";
  return {
    event,
    level,
    timestamp: clock().toISOString(),
    agentId: fields.agentId,
    orgId: fields.orgId ?? null,
    task: fields.task,
    promptVersion: fields.promptVersion ?? null,
    model: fields.model ?? null,
    inputTokens: fields.inputTokens ?? null,
    outputTokens: fields.outputTokens ?? null,
    costCents: fields.costCents ?? null,
    outcome: fields.outcome ?? null,
    error: fields.error ?? null,
    latencyMs: fields.latencyMs ?? null,
    leaseId: fields.leaseId ?? null,
    attempt: fields.attempt ?? null,
  };
}

export function createStructuredAgentLogger(
  sink: AgentLogSink = (event) => { console.log(JSON.stringify(event)); },
  clock: () => Date = () => new Date(),
): AgentRunLogger {
  return {
    async start(fields) {
      await sink(normalize("agent.run.start", fields, clock));
    },
    async finish(fields) {
      await sink(normalize("agent.run.finish", fields, clock));
    },
  };
}

export function createNoopAgentRunLogger(): AgentRunLogger {
  return { start() {}, finish() {} };
}
