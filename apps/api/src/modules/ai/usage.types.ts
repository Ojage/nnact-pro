import type { AiProviderId } from "@nnact/shared";

export interface UsageRecordDraft {
  orgId: string;
  provider: AiProviderId;
  model: string;
  task: string;
  runId?: string | null;
  inputTokens?: number;
  outputTokens?: number;
  imageCount?: number;
  latencyMs?: number;
  costCents: number;
}
