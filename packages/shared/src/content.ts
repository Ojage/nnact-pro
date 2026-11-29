// Content Studio domain types — shared across api, web, and marketing site.

import type { ProviderCapabilities, PublishingChannel } from "./content.types.js";
export type { AiBriefContentType, BodyDocumentMediaMap, ChannelPublicationDTO, ChannelPublicationStatus, ChannelVariantDTO, ConnectionStatus, ContentCategoryDTO, ContentItemDTO, ContentMediaDTO, ContentMediaFacetsDTO, ContentMediaQuery, ContentSeoMetadata, ContentStatus, ContentType, ContentVersionDTO, ContentVisibility, MediaSource, MediaUseFor, ProviderCapabilities, PublicContentItemDTO, PublicationAttemptDTO, PublishingChannel, PublishingConnectionDTO, PublishingErrorCode, ResolvedMedia, SpecificMediaUseFor } from "./content.types.js";

export const CONTENT_TYPES = [
  "ARTICLE",
  "MAINTENANCE_TIP",
  "FIELD_STORY",
  "PROJECT_SHOWCASE",
  "ANNOUNCEMENT",
  "CAMPAIGN",
  "VIDEO",
  "SOCIAL_POST",
] as const;

export const CONTENT_STATUSES = [
  "DRAFT",
  "IN_REVIEW",
  "APPROVED",
  "SCHEDULED",
  "PUBLISHING",
  "PUBLISHED",
  "ARCHIVED",
  "REJECTED",
] as const;

export const CONTENT_VISIBILITY = ["PUBLIC", "UNLISTED", "PRIVATE"] as const;

export const PUBLISHING_CHANNELS = [
  "WEBSITE",
  "LINKEDIN",
  "FACEBOOK",
  "INSTAGRAM",
] as const;

export const CHANNEL_PUBLICATION_STATUSES = [
  "DRAFT",
  "READY",
  "SCHEDULED",
  "QUEUED",
  "PUBLISHING",
  "PUBLISHED",
  "FAILED",
  "CANCELLED",
] as const;

export const CONNECTION_STATUSES = [
  "CONNECTED",
  "DISCONNECTED",
  "EXPIRED",
  "ERROR",
] as const;

export const PUBLISHING_ERROR_CODES = [
  "AUTH_EXPIRED",
  "PERMISSION_DENIED",
  "RATE_LIMITED",
  "INVALID_CONTENT",
  "INVALID_MEDIA",
  "PROVIDER_UNAVAILABLE",
  "NETWORK_ERROR",
  "UNSUPPORTED_OPERATION",
  "UNKNOWN_PROVIDER_ERROR",
] as const;

/**
 * RBAC helpers for the client. These must mirror the role checks enforced in
 * `apps/api/src/routes/content.ts`, which is the actual security boundary —
 * a client gate is only there to avoid offering a button that will 403.
 *
 * Verified against the routes: submit-review accepts any staff; approve,
 * reject, publish and unpublish are owner-only; schedule is owner or
 * dispatcher. `CONTENT_PUBLISH_ROLES` previously listed `dispatcher` while
 * the publish route rejects them, which would have rendered a Publish button
 * that always failed.
 */
export const CONTENT_CREATE_ROLES = ["owner", "dispatcher"] as const;
export const CONTENT_REVIEW_ROLES = ["owner", "dispatcher"] as const;
export const CONTENT_APPROVE_ROLES = ["owner"] as const;
export const CONTENT_PUBLISH_ROLES = ["owner"] as const;
export const CONTENT_SCHEDULE_ROLES = ["owner", "dispatcher"] as const;
export const CONTENT_INTEGRATION_ROLES = ["owner"] as const;

/**
 * The post kinds the automation planner can actually emit.
 *
 * A strict subset of CONTENT_TYPES: the other kinds (PROJECT_SHOWCASE,
 * ANNOUNCEMENT, …) are authored by hand in Content Studio and never scheduled,
 * so an image labelled for one of those would never be selected. Defining this
 * once and deriving the gallery's label taxonomy from it keeps the two from
 * drifting apart.
 */
export const AI_BRIEF_CONTENT_TYPES = ["ARTICLE", "MAINTENANCE_TIP", "FIELD_STORY"] as const;

/**
 * What kind of automated post an asset is intended to illustrate.
 *
 * `ANY` is the catch-all for a generally useful asset, and is stored as NULL
 * because every row uploaded before labelling existed is unlabelled but
 * otherwise perfectly valid. See `ContentMediaDTO.useFor`.
 */
export const MEDIA_USE_FOR = ["ANY", ...AI_BRIEF_CONTENT_TYPES] as const;

/** The subset that actually constrains selection. `ANY`/null never matches exactly. */
export const SPECIFIC_MEDIA_USE_FOR = AI_BRIEF_CONTENT_TYPES;

export const MEDIA_SOURCES = ["manual", "ai_generated"] as const;

export const PROVIDER_CAPABILITIES: Record<PublishingChannel, ProviderCapabilities> = {
  WEBSITE: {
    channel: "WEBSITE",
    supportsText: true,
    supportsLink: true,
    supportsImages: true,
    supportsVideo: true,
    supportsScheduling: true,
    supportsUpdate: true,
    supportsDelete: true,
    supportsCarousel: false,
    maxTextLength: 100_000,
    maxImages: 50,
  },
  LINKEDIN: {
    channel: "LINKEDIN",
    supportsText: true,
    supportsLink: true,
    supportsImages: true,
    supportsVideo: false,
    supportsScheduling: false,
    supportsUpdate: false,
    supportsDelete: true,
    supportsCarousel: false,
    maxTextLength: 3_000,
    maxImages: 9,
  },
  FACEBOOK: {
    channel: "FACEBOOK",
    supportsText: true,
    supportsLink: true,
    supportsImages: true,
    supportsVideo: true,
    supportsScheduling: false,
    supportsUpdate: true,
    supportsDelete: true,
    supportsCarousel: true,
    maxTextLength: 63_206,
    maxImages: 10,
  },
  INSTAGRAM: {
    channel: "INSTAGRAM",
    supportsText: true,
    supportsLink: false,
    supportsImages: true,
    supportsVideo: true,
    supportsScheduling: false,
    supportsUpdate: false,
    supportsDelete: true,
    supportsCarousel: true,
    maxTextLength: 2_200,
    maxImages: 10,
  },
};
