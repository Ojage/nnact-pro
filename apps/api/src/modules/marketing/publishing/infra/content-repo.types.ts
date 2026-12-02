import type { contentMedia } from "@nnact/db";

export interface ContentListParams {
  orgId: string;
  skip: number;
  take: number;
  status?: string;
  type?: string;
  search?: string;
}

export interface CreateContentInput {
  orgId: string;
  authorId: string;
  type: string;
  title: string;
  slug: string;
  summary?: string | null;
  body?: string | null;
  bodyDocument?: unknown | null;
  bodyHtml?: string | null;
  bodyMarkdown?: string | null;
  categoryId?: string | null;
  tagIds?: string[];
  featuredMediaId?: string | null;
  visibility?: string;
  language?: string;
  seo?: {
    seoTitle?: string | null;
    seoDescription?: string | null;
    canonicalUrl?: string | null;
    openGraphTitle?: string | null;
    openGraphDescription?: string | null;
    openGraphMediaId?: string | null;
  };
}

export interface UpdateContentInput {
  orgId: string;
  contentId: string;
  editorId: string;
  body?: string;
  bodyDocument?: unknown | null;
  bodyHtml?: string | null;
  bodyMarkdown?: string | null;
  summary?: string | null;
  type?: string;
  visibility?: string;
  language?: string;
  featuredMediaId?: string | null;
  categoryId?: string | null;
  tagIds?: string[];
  seo?: {
    seoTitle?: string | null;
    seoDescription?: string | null;
    canonicalUrl?: string | null;
    openGraphTitle?: string | null;
    openGraphDescription?: string | null;
    openGraphMediaId?: string | null;
  };
}

export type MediaRow = typeof contentMedia.$inferSelect;
