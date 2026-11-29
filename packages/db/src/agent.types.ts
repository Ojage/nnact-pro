import type { AgentLanguage, AgentUrgency, JobDraft } from "@nnact/shared";
import type { agentControls, agentDeadLetters, agentLeases, agentMedia, agentRuns, conversations, messages, whatsappConfigs } from "./agent.js";

export interface AgentMessageMediaRef {
  id: string;
  kind: "image" | "audio";
  contentType: string;
  fileName: string | null;
  waMediaId: string | null;
}

export interface AgentRunIO {
  draft?: JobDraft;
  prompt?: string;
  transcript?: string;
  [key: string]: unknown;
}

export type WhatsAppConfig = typeof whatsappConfigs.$inferSelect;

export type Conversation = typeof conversations.$inferSelect;

export type AgentMessage = typeof messages.$inferSelect;

export type AgentMedia = typeof agentMedia.$inferSelect;

export type AgentRun = typeof agentRuns.$inferSelect;

export type AgentLease = typeof agentLeases.$inferSelect;

export type AgentControl = typeof agentControls.$inferSelect;

export type AgentDeadLetter = typeof agentDeadLetters.$inferSelect;

export type AgentLanguageCode = AgentLanguage;

export type AgentUrgencyCode = AgentUrgency;
