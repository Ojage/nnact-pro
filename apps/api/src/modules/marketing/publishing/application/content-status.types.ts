import type { ContentStatus } from "@nnact/shared";

// PUBLISHING_FAILED is a derived display state; we model the failure on channel
// publications. Map any unknown target to a safe fallback.
export type ContentTransitionTarget = ContentStatus | "FAILED_PUBLISH";
