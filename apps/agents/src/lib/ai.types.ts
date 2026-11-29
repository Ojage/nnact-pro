import type { AiProviderRegistry } from "../../../api/src/modules/ai/registry.ts";

export type ProviderOrder = Parameters<AiProviderRegistry["generateTextWithFallback"]>[2];
