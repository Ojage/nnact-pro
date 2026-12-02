import type { AI_BRIEF_CONTENT_TYPES, CHANNEL_PUBLICATION_STATUSES, CONNECTION_STATUSES, CONTENT_STATUSES, CONTENT_TYPES, CONTENT_VISIBILITY, MEDIA_SOURCES, MEDIA_USE_FOR, PUBLISHING_CHANNELS, PUBLISHING_ERROR_CODES } from "./content.js";
import type { BodyDocument } from "./content-document.js";

export type ContentType = (typeof CONTENT_TYPES)[number];

export type ContentStatus = (typeof CONTENT_STATUSES)[number];

export type ContentVisibility = (typeof CONTENT_VISIBILITY)[number];

export type PublishingChannel = (typeof PUBLISHING_CHANNELS)[number];

export type ChannelPublicationStatus = (typeof CHANNEL_PUBLICATION_STATUSES)[number];

export type ConnectionStatus = (typeof CONNECTION_STATUSES)[number];

export type PublishingErrorCode = (typeof PUBLISHING_ERROR_CODES)[number];

export interface ContentSeoMetadata {
  seoTitle?: string | null;
  seoDescription?: string | null;
  canonicalUrl?: string | null;
  openGraphTitle?: string | null;
  openGraphDescription?: string | null;
  openGraphMediaId?: string | null;
}

/**
 * A resolved public media asset referenced by a structured body document.
 * Only media approved for marketing is ever surfaced here; operational photos
 * never leak into public responses.
 */
export interface ResolvedMedia {
  url: string;
  alt?: string | null;
  caption?: string | null;
  contentType: string;
}

/** mediaId -> resolved asset map, covering every media reference in `bodyDocument`. */
export type BodyDocumentMediaMap = Record<string, ResolvedMedia>;

export interface ContentItemDTO {
  id: string;
  orgId: string;
  type: ContentType;
  title: string;
  slug: string;
  summary?: string | null;
  /** Plain-text body. Canonical authored content lives in `bodyDocument`. */
  body: string;
  /** Canonical structured body (BlockNote serialized document), when present. */
  bodyDocument?: BodyDocument | null;
  /** Server-generated sanitized HTML derived from `bodyDocument` at save time. */
  bodyHtml?: string | null;
  /** Server-generated Markdown derived from `bodyDocument` at save time. */
  bodyMarkdown?: string | null;
  /** Resolved media referenced by `bodyDocument` (approved only). */
  bodyMedia?: BodyDocumentMediaMap;
  status: ContentStatus;
  visibility: ContentVisibility;
  language: string;
  revision: number;
  featuredMediaId?: string | null;
  authorId?: string | null;
  categoryId?: string | null;
  tagIds: string[];
  seo: ContentSeoMetadata;
  approvedBy?: string | null;
  approvedAt?: string | null;
  publishedAt?: string | null;
  scheduledAt?: string | null;
  sourceJobId?: string | null;
  createdAt: string;
  updatedAt: string;
}

export interface ContentVersionDTO {
  id: string;
  contentId: string;
  version: number;
  title: string;
  summary?: string | null;
  body: string;
  editorId?: string | null;
  createdAt: string;
}

export interface ChannelVariantDTO {
  id: string;
  contentId: string;
  channel: PublishingChannel;
  enabled: boolean;
  titleOverride?: string | null;
  bodyOverride?: string | null;
  caption?: string | null;
  mediaOverrideId?: string | null;
  linkBehavior?: string | null;
  hashtags: string[];
  status: ChannelPublicationStatus;
  lastGeneratedAt?: string | null;
}

export interface ChannelPublicationDTO {
  id: string;
  contentId: string;
  channel: PublishingChannel;
  status: ChannelPublicationStatus;
  providerPublicationId?: string | null;
  externalUrl?: string | null;
  scheduledAt?: string | null;
  publishedAt?: string | null;
  lastErrorCode?: PublishingErrorCode | null;
  lastErrorMessage?: string | null;
  attemptCount: number;
  createdAt: string;
  updatedAt: string;
}

export interface PublicationAttemptDTO {
  id: string;
  publicationId: string;
  attemptNumber: number;
  startedAt: string;
  completedAt?: string | null;
  providerStatus?: string | null;
  errorCode?: PublishingErrorCode | null;
  errorMessage?: string | null;
  retryable: boolean;
  providerRequestId?: string | null;
}

export interface PublishingConnectionDTO {
  id: string;
  orgId: string;
  channel: PublishingChannel;
  status: ConnectionStatus;
  accountName?: string | null;
  accountId?: string | null;
  lastValidatedAt?: string | null;
  lastError?: string | null;
  metadata?: Record<string, unknown>;
  createdAt: string;
  updatedAt: string;
}

export interface ContentCategoryDTO {
  id: string;
  orgId: string;
  name: string;
  slug: string;
  description?: string | null;
}

export type AiBriefContentType = (typeof AI_BRIEF_CONTENT_TYPES)[number];

export type MediaUseFor = (typeof MEDIA_USE_FOR)[number];

export type SpecificMediaUseFor = AiBriefContentType;

export type MediaSource = (typeof MEDIA_SOURCES)[number];

export interface ContentMediaDTO {
  id: string;
  orgId: string;
  storageKey: string;
  contentType: string;
  fileName?: string | null;
  altText?: string | null;
  caption?: string | null;
  approvedForMarketing: boolean;
  source?: string | null;
  photoId?: string | null;
  uploadedBy?: string | null;
  createdAt: string;
  /** Absolute, publicly fetchable URL. The gallery renders this directly. */
  url: string;
  useFor?: MediaUseFor | null;
  tags: string[];
  archived: boolean;
  /** Only set on `ai_generated` assets: the prompt the image was made from. */
  aiPrompt?: string | null;
  /** How many automated posts have used this asset. Drives least-used-first. */
  aiUsageCount: number;
  aiLastUsedAt?: string | null;
}

/** Query for the gallery grid. Every field is optional and they combine with AND. */
export interface ContentMediaQuery {
  /** `null` means "any label", `ANY` means "explicitly unlabelled or general". */
  useFor?: MediaUseFor | null;
  tags?: string[];
  source?: MediaSource | null;
  /** Text matched against file name, alt text, caption and tags. */
  search?: string;
  archived?: boolean;
  limit?: number;
  offset?: number;
}

/** One row of the gallery filter bar, so the UI need not hardcode the taxonomy. */
export interface ContentMediaFacetsDTO {
  total: number;
  byUseFor: Record<string, number>;
  bySource: Record<string, number>;
  byTag: { tag: string; count: number }[];
  unlabelled: number;
  /** How many assets the caller's *current* filter matches, for "showing N of M". */
  filtered?: number;
}

export interface PublicContentItemDTO {
  id: string;
  type: ContentType;
  title: string;
  slug: string;
  summary?: string | null;
  body: string;
  bodyDocument?: BodyDocument | null;
  bodyHtml?: string | null;
  bodyMarkdown?: string | null;
  /** Resolved media referenced by `bodyDocument` (approved only). */
  bodyMedia?: BodyDocumentMediaMap;
  publishedAt: string;
  updatedAt: string;
  category?: { id: string; name: string; slug: string } | null;
  tags: { id: string; name: string; slug: string }[];
  author?: { id: string; name: string } | null;
  featuredImage?: { url: string; alt?: string | null } | null;
  seo: ContentSeoMetadata;
}

export interface ProviderCapabilities {
  channel: PublishingChannel;
  supportsText: boolean;
  supportsLink: boolean;
  supportsImages: boolean;
  supportsVideo: boolean;
  supportsScheduling: boolean;
  supportsUpdate: boolean;
  supportsDelete: boolean;
  supportsCarousel: boolean;
  maxTextLength: number;
  maxImages: number;
}
