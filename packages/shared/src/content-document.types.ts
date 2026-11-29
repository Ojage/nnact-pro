import type { NNACT_BLOCK_TYPES } from "./content-document.js";

// Structured body-document — the canonical serialized article representation.
//
// We store BlockNote's native block document (a plain, JSON-serializable tree of
// `{ type, props, content, children }` nodes) as `body_document` in the DB. This
// module is the ONLY place that knows how to interpret those nodes and turn them
// into generated representations (HTML / Markdown / plain text / channel payloads).
//
// It is intentionally dependency-free and pure so it can run identically in:
//   - the browser (editor preview, autosave)
//   - the API/worker (publishing jobs with no browser)
//   - the public marketing website (lightweight rendering)
//
// The publishing providers never see this structure directly; they receive the
// normalized strings produced here. Adding a custom NNACT block only requires a
// renderer in this module (+ the matching editor block) — no provider changes.
export type BodyDocument = BodyBlock[];

// Minimal structural types for the canonical document. Every field is plain JSON.
export interface InlineText {
  type: "text";
  text: string;
  styles?: Record<string, boolean>;
}

export type InlineContent = string | InlineText[] | (string | InlineText)[] | null | undefined;

export interface BodyBlock {
  type: string;
  props?: Record<string, unknown>;
  content?: InlineContent;
  children?: BodyBlock[];
}

export type NnactBlockType = (typeof NNACT_BLOCK_TYPES)[number];

export interface NnactMaintenanceTipProps {
  title?: string | null;
  body: string;
  variant?: string | null;
}

export interface NnactSafetyNoticeProps {
  severity?: "INFO" | "CAUTION" | "WARNING";
  title?: string | null;
  body?: string | null;
}

export interface NnactServiceCtaProps {
  title?: string | null;
  description?: string | null;
  ctaLabel?: string | null;
  ctaUrl?: string | null;
  serviceType?: string | null;
}

export interface NnactYoutubeProps {
  url: string;
  videoId?: string | null;
  caption?: string | null;
}

export interface NnactMediaRef {
  mediaId: string;
  altText?: string | null;
  caption?: string | null;
}

export interface NnactImageGalleryProps {
  images: NnactMediaRef[];
  layout?: string | null;
}

export interface NnactBeforeAfterProps {
  before: NnactMediaRef | null;
  after: NnactMediaRef | null;
  caption?: string | null;
}

export interface NnactProjectHighlightProps {
  title?: string | null;
  serviceType?: string | null;
  summary?: string | null;
  location?: string | null;
  media?: NnactMediaRef | null;
  link?: string | null;
}

export interface NnactTestimonialProps {
  quote: string;
  customerDisplayName?: string | null;
  company?: string | null;
  serviceType?: string | null;
}

/** Inline uploaded image; `url` is the ContentMedia id (UUID). Resolved
 * server-side against approved-for-marketing media only. */
export interface NnactUploadedImageProps {
  url: string;
  altText?: string | null;
  caption?: string | null;
}

/**
 * Render a block tree to semantic, XSS-safe HTML. Any block that carries an
 * attribute value coming from author input is HTML-escaped. Media URLs are not
 * embedded here (the resolver provides safe public URLs); callers pass a
 * `resolveMedia` fn that returns an absolute, authorizeable URL string.
 */
export interface HtmlRenderOptions {
  /** Map a mediaId to a safe public URL. Required to render image blocks. */
  resolveMedia?: (mediaId: string) => string | null;
  /** The site origin for canonical links. */
  siteUrl?: string;
}

export interface ChannelPayload {
  text: string;
  excerpt?: string | null;
  mediaCount: number;
}
