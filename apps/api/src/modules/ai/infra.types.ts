import type { AiProviderId } from "@nnact/shared";

export type DecryptedConfig = {
  provider: AiProviderId;
  apiKey: string;
  baseUrl: string | null;
  timeoutMs: number;
  defaultTextModel: string | null;
  defaultImageModel: string | null;
  options: Record<string, unknown>;
};
