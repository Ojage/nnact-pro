
import type { AiProviderCapabilities, AiProviderId } from "./ai.types.js";
export type { AiAutomationMode, AiAutomationSettingsDTO, AiCapability, AiHealthDTO, AiImageStrategy, AiProviderCapabilities, AiProviderConfigDTO, AiProviderConfigWrite, AiProviderId, AiProviderStatus, AiRunDTO, AiRunState, AiSlot, AiUsageAnalyticsDTO, AiUsageBucketDTO, AiUsageDailyDTO, AiUsageGroupDTO, AiUsageSummaryDTO, AudioTranscriptionRequest, AudioTranscriptionResult, ContentBriefDTO, ImageGenerationRequest, ImageGenerationResult, ImageQualityAssessmentDTO, QualityAssessmentDTO, TextGenerationRequest, TextGenerationResult, VisionAnalysisRequest, VisionAnalysisResult, WeeklyDigestDTO } from "./ai.types.js";

// Autonomous AI content automation — shared domain types.
// These are deliberately thin DTOs: they cross the API boundary (admin UI) and
// the worker boundary (state machine). Provider SDK DTOs never appear here.

export const AI_PROVIDERS = ["OPENAI", "CLAUDE", "GROK"] as const;

export const AI_PROVIDER_STATUSES = ["CONNECTED", "DISCONNECTED", "INVALID", "DEGRADED"] as const;

export const AI_CAPABILITIES = [
  "textGeneration",
  "structuredOutput",
  "visionInput",
  "imageGeneration",
  "imageEditing",
  "embeddings",
  "toolUse",
] as const;

export const AI_PROVIDER_CAPABILITIES: Record<AiProviderId, AiProviderCapabilities> = {
  OPENAI: {
    textGeneration: true,
    structuredOutput: true,
    visionInput: true,
    imageGeneration: true,
    imageEditing: true,
    embeddings: true,
    toolUse: false,
    maxContextTokens: 128_000,
  },
  CLAUDE: {
    textGeneration: true,
    structuredOutput: true,
    visionInput: true,
    imageGeneration: false,
    imageEditing: false,
    embeddings: false,
    toolUse: true,
    maxContextTokens: 200_000,
  },
  GROK: {
    textGeneration: true,
    structuredOutput: true,
    visionInput: true,
    imageGeneration: false,
    imageEditing: false,
    embeddings: true,
    toolUse: false,
    maxContextTokens: 131_072,
  },
};

// ── Automation domain ──────────────────────────────────────────────────────

export const AI_RUN_STATES = [
  "SCHEDULED",
  "PLANNING",
  "GENERATING_TEXT",
  "REVIEWING_TEXT",
  "SELECTING_MEDIA",
  "GENERATING_IMAGE",
  "REVIEWING_IMAGE",
  "CREATING_CONTENT",
  "PUBLISHING_WEBSITE",
  "PUBLISHING_LINKEDIN",
  "PUBLISHING_FACEBOOK",
  "PUBLISHED",
  "PARTIALLY_PUBLISHED",
  "NEEDS_ATTENTION",
  "FAILED",
  "CANCELLED",
] as const;

export const AI_SLOTS = ["MORNING", "EVENING"] as const;

export const AI_MODES = ["AUTO_PUBLISH_WITH_GUARDRAILS", "DRAFT_ONLY", "RESERVE_ONLY"] as const;

export const AI_IMAGE_STRATEGIES = ["USE_EXISTING", "ENHANCE_EXISTING", "GENERATE_NEW"] as const;

