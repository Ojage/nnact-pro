import type { AUTOMATION_SOCIAL_CHANNELS } from "./automation.js";
import type { AiAutomationRuntimePorts, AiRunStorePort } from "./ports.js";
import type { AiProviderRegistry } from "./registry.js";
import type { AiAutomationSettingsDTO } from "@nnact/shared";

export type AutomationSocialChannel = (typeof AUTOMATION_SOCIAL_CHANNELS)[number];

export interface AutomationEngineDeps extends AiAutomationRuntimePorts {
  registry: AiProviderRegistry;
  publicApiBaseUrl: string;
}

export interface SlotRun {
  orgId: string;
  settings: AiAutomationSettingsDTO;
  run: NonNullable<Awaited<ReturnType<AiRunStorePort["getRun"]>>>;
}
