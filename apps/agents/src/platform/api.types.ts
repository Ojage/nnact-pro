export interface AgentPlatformApiOptions {
  apiUrl: string;
  tokenFor: (orgId: string) => string;
}

export interface StartRunInput {
  orgId: string;
  task: string;
  input: Record<string, unknown>;
  conversationId?: string | null;
  messageId?: string | null;
  jobId?: string | null;
  promptVersion?: string | null;
  leaseId?: string;
}

export interface FinishRunInput {
  orgId: string;
  state: "completed" | "failed" | "skipped";
  output?: Record<string, unknown>;
  provider?: string | null;
  model?: string | null;
  costCents?: number | null;
  error?: string | null;
  jobId?: string | null;
  latencyMs?: number | null;
  promptVersion?: string | null;
  inputTokens?: number | null;
  outputTokens?: number | null;
  outcome?: string | null;
}

export interface CreateMessageInput {
  orgId: string;
  conversationId: string;
  externalId?: string | null;
  direction: "inbound" | "outbound";
  fromAddress?: string | null;
  toAddress?: string | null;
  text?: string | null;
  transcript?: string | null;
  followUpIndex?: number | null;
  sentAt?: string | null;
}

export interface UpdateConversationInput {
  orgId: string;
  needsTemplate?: boolean;
  followUpCount?: number;
  state?: "open" | "awaiting_customer" | "needs_choice" | "needs_template" | "closed";
  lastMessageAt?: string | null;
}
