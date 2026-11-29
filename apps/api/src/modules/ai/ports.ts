// AI ports — the automation application layer depends only on these interfaces.
// Concrete adapters (HTTP to OpenAI/Anthropic/xAI) live in adapters.ts, DB-backed
// repositories in infra.ts, and the registry wires them together. Adding a new
// provider means implementing TextProviderPort (+ optionally Image/Vision) and
// registering it — application code never branches on provider names.
import type { AiSlot } from "@nnact/shared";
import { AI_RUN_STATES } from "@nnact/shared";

import type { TextProviderPort } from "./ports.types.js";
export type { AiAdapterFactory, AiAutomationRuntimePorts, AiAutomationSettingsPort, AiHealthReport, AiPromptTemplateStorePort, AiProviderConfigStorePort, AiProviderProbeResult, AiReserveStorePort, AiRunListQuery, AiRunStorePort, AiUsageStorePort, AudioProviderPort, ImageProviderPort, LogoCompositorPort, NotificationsPort, QualityAssessorPort, ReserveItemDTO, TextProviderPort, VisionProviderPort } from "./ports.types.js";

/** States a run never leaves on its own. */
export const TERMINAL_RUN_STATES = ["PUBLISHED", "PARTIALLY_PUBLISHED", "FAILED", "CANCELLED"] as const;

/** States that may be picked up for execution. Mirrors the claimRun WHERE clause. */
export const CLAIMABLE_RUN_STATES = ["SCHEDULED", "NEEDS_ATTENTION", "FAILED"] as const;

/**
 * Work-in-progress states: a run only leaves one of these by finishing or by a
 * crash. Derived from AI_RUN_STATES so a new pipeline stage cannot be added
 * without the stale sweep and operator Cancel learning about it.
 */
export const WIP_RUN_STATES = AI_RUN_STATES.filter(
  (s) => !TERMINAL_RUN_STATES.includes(s as never) && !CLAIMABLE_RUN_STATES.includes(s as never),
);

