import type { AiProviderRegistry } from "./registry.js";
import type { AiProviderId } from "@nnact/shared";

export interface QualityDeps {
  registry: AiProviderRegistry;
  reviewOrder: AiProviderId[];
  threshold: number;
}

export type UrlSafeProvider = NonNullable<Parameters<QualityDeps["registry"]["visionFactory"]>[1]>;
