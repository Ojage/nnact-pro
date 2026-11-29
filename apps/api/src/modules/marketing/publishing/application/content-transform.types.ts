import type { BodyDocument, BodyDocumentMediaMap } from "@nnact/shared";

export interface DerivedContent {
  body: string; // plain text (used by text channels + list/search fallback)
  bodyDocument: BodyDocument | null;
  bodyHtml: string | null;
  bodyMarkdown: string | null;
  /** mediaId -> resolved public asset map (approved only). */
  bodyMedia: BodyDocumentMediaMap;
}
