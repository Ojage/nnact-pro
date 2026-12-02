import type { AiProviderConfigStorePort, AiUsageStorePort } from "./ports.js";
import type { AiProviderId } from "@nnact/shared";

export interface AiRegistryDeps {
  configStore: AiProviderConfigStorePort;
  usage?: AiUsageStorePort | null;
  fake?: boolean;
}

export interface AiProviderAttempt {
  provider: AiProviderId;
  ok: boolean;
  error?: string | null;
}
