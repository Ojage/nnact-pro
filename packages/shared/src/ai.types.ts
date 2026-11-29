import type { AI_CAPABILITIES, AI_IMAGE_STRATEGIES, AI_MODES, AI_PROVIDERS, AI_PROVIDER_STATUSES, AI_RUN_STATES, AI_SLOTS } from "./ai.js";
import type { AiBriefContentType } from "./content.js";

export type AiProviderId = (typeof AI_PROVIDERS)[number];

export type AiProviderStatus = (typeof AI_PROVIDER_STATUSES)[number];

export type AiCapability = (typeof AI_CAPABILITIES)[number];

export interface AiProviderCapabilities {
  textGeneration: boolean;
  structuredOutput: boolean;
  visionInput: boolean;
  imageGeneration: boolean;
  imageEditing: boolean;
  embeddings: boolean;
  toolUse: boolean;
  maxContextTokens: number;
}

/** Public provider configuration (never contains the API key). */
export interface AiProviderConfigDTO {
  provider: AiProviderId;
  enabled: boolean;
  status: AiProviderStatus;
  capabilities: AiProviderCapabilities;
  defaultTextModel: string | null;
  defaultImageModel: string | null;
  timeoutMs: number;
  priority: number;
  lastError: string | null;
  lastCheckedAt: string | null;
  options: Record<string, unknown>;
}

export interface AiProviderConfigWrite {
  enabled?: boolean;
  apiKey?: string | null;
  defaultTextModel?: string | null;
  defaultImageModel?: string | null;
  timeoutMs?: number;
  priority?: number;
  options?: Record<string, unknown>;
}

// ── Port DTOs (provider-normalized, SDK-free) ──────────────────────────────
export interface TextGenerationRequest {
  prompt: string;
  /** Optional images for structured vision through the existing text ports. */
  images?: { mediaType: string; dataBase64: string }[];
  system?: string | null;
  /** Force valid JSON on the model output when the provider supports it. */
  structured?: boolean;
  maxTokens?: number;
  temperature?: number;
  /** Short task label for usage metering. */
  task?: string;
  /** Link provider usage to a domain run (agent_runs.id, ai_generation_runs.id). */
  runId?: string;
}

export interface AudioTranscriptionRequest {
  /** Raw audio bytes; kept as Buffer at the API boundary. */
  audio: Uint8Array;
  fileName: string;
  contentType: string;
  language?: string | null;
  task?: string;
  runId?: string;
}

export interface AudioTranscriptionResult {
  provider: AiProviderId;
  model: string;
  text: string;
  durationMs: number;
  latencyMs: number;
}

export interface TextGenerationResult {
  provider: AiProviderId;
  model: string;
  content: string;
  /** Parsed JSON when structured=true. */
  structuredData?: Record<string, unknown> | null;
  inputTokens: number;
  outputTokens: number;
  latencyMs: number;
  providerRequestId: string | null;
}

export interface ImageGenerationRequest {
  prompt: string;
  negativePrompt?: string | null;
  size: string; // "1024x1024"
  referenceAssetIds?: string[];
  task?: string;
}

export interface ImageGenerationResult {
  provider: AiProviderId;
  model: string;
  contentType: string; // image/png, image/jpeg, ...
  buffer: ArrayBuffer;
  bytes: number;
  width?: number | null;
  height?: number | null;
  latencyMs: number;
  providerRequestId: string | null;
}

export interface VisionAnalysisRequest {
  prompt: string;
  /** base64-encoded images. */
  images: { mediaType: string; dataBase64: string }[];
  task?: string;
}

export interface VisionAnalysisResult {
  provider: AiProviderId;
  model: string;
  verdict: "PASS" | "FAIL";
  score: number; // 0..100
  issues: string[];
  summary: string;
  latencyMs: number;
  providerRequestId: string | null;
  /** Token counts from the provider `usage` block, for cost metering. */
  inputTokens: number;
  outputTokens: number;
}

export type AiRunState = (typeof AI_RUN_STATES)[number];

export type AiSlot = (typeof AI_SLOTS)[number];

export type AiAutomationMode = (typeof AI_MODES)[number];

export type AiImageStrategy = (typeof AI_IMAGE_STRATEGIES)[number];

export interface ContentBriefDTO {
  topic: string;
  angle: string;
  audience: string;
  serviceCategory: string;
  contentType: AiBriefContentType;
  primaryMessage: string;
  cta: string;
  desiredLength: number;
  imageDirection: string;
}

export interface QualityAssessmentDTO {
  relevance: number;
  clarity: number;
  brandVoice: number;
  factualSafety: number;
  technicalSafety: number;
  duplicationRisk: number;
  seoQuality: number;
  overall: number;
  blockingIssues: string[];
  publishDecision: "PUBLISH" | "REGENERATE" | "BLOCK";
}

export interface ImageQualityAssessmentDTO {
  verdict: "PASS" | "FAIL";
  score: number;
  issues: string[];
}

export interface AiAutomationSettingsDTO {
  orgId: string;
  enabled: boolean;
  mode: AiAutomationMode;
  timezone: string;
  morningTime: string;
  eveningTime: string;
  enabledDays: string[];
  channels: string[];
  textProviderOrder: AiProviderId[];
  imageProvider: AiProviderId | null;
  reviewProvider: AiProviderId | null;
  reserveEnabled: boolean;
  reserveTarget: number;
  qualityThreshold: number;
  catchUpWindowMinutes: number;
  maxRetries: number;
  maxImagesPerSlot: number;
  maxAiCallsPerSlot: number;
  dailyBudgetCents: number;
  monthlyBudgetCents: number;
  lastMorningRunAt: string | null;
  lastEveningRunAt: string | null;
  nextMorningRunAt: string | null;
  nextEveningRunAt: string | null;
  lastDigestSentAt: string | null;
  killSwitch: boolean;
}

export interface AiRunDTO {
  id: string;
  orgId: string;
  slotKey: string;
  slot: AiSlot;
  scheduledDate: string;
  state: AiRunState;
  topic: string | null;
  angle: string | null;
  categoryName: string | null;
  contentType: string | null;
  contentId: string | null;
  canonicalUrl: string | null;
  websitePublished: boolean;
  linkedinPublished: boolean;
  /**
   * Facebook cross-publish result.
   *
   * Unlike `linkedinPublished` this has no dedicated column: `ai_generation_runs`
   * would need a migration, and the migration toolchain is currently unable to
   * generate one. It is recorded in `aiMetadata.social` instead.
   * `channel_publications` remains the authoritative per-channel record.
   */
  facebookPublished: boolean;
  writerProvider: string | null;
  reviewProvider: string | null;
  imageProvider: string | null;
  imageSourceType: string | null;
  quality: number | null;
  reserveUsed: boolean;
  error: string | null;
  /**
   * Free-form run metadata. Carries the rejected draft when the quality gate
   * blocks an article, so a blocked run can be diagnosed without having to
   * reproduce generation. Never rendered to end users — it can contain
   * unreviewed copy.
   */
  aiMetadata: Record<string, unknown> | null;
  attempts: number;
  startedAt: string | null;
  completedAt: string | null;
  createdAt: string;
  updatedAt: string | null;
}

export interface AiUsageSummaryDTO {
  today: AiUsageBucketDTO;
  month: AiUsageBucketDTO;
  byProvider: Record<string, AiUsageBucketDTO>;
}

export interface AiUsageBucketDTO {
  calls: number;
  inputTokens: number;
  outputTokens: number;
  images: number;
  costCents: number;
}

export interface AiUsageDailyDTO {
  date: string;
  calls: number;
  images: number;
  costCents: number;
  inputTokens: number;
  outputTokens: number;
}

export interface AiUsageGroupDTO {
  key: string;
  calls: number;
  images: number;
  costCents: number;
  inputTokens: number;
  outputTokens: number;
}

export interface AiUsageAnalyticsDTO {
  daily: AiUsageDailyDTO[];
  byTask: AiUsageGroupDTO[];
  byModel: AiUsageGroupDTO[];
}

export interface AiHealthDTO {
  automation: "HEALTHY" | "DEGRADED" | "CRITICAL";
  automationEnabled: boolean;
  lastMorningRunAt: string | null;
  lastEveningRunAt: string | null;
  nextMorningRunAt: string | null;
  nextEveningRunAt: string | null;
  websiteHealthy: boolean;
  linkedInHealthy: boolean;
  queueHealthy: boolean;
  providers: Record<AiProviderId, AiProviderStatus>;
  reserveAvailable: number;
  reserveTarget: number;
}

export interface WeeklyDigestDTO {
  websitePublished: number;
  linkedinPublished: number;
  providerFallbacks: number;
  generatedImages: number;
  existingImagesUsed: number;
  blockedPosts: number;
  totalCostCents: number;
}
