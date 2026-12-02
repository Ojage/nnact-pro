import type { AiProviderId } from "@nnact/shared";

export interface StructuredTextResult {
  content: string;
  structured: Record<string, unknown> | null;
  provider: AiProviderId | null;
}
