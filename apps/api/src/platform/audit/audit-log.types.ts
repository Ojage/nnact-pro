import type { Queryable } from "@nnact/db";

export interface AuditEntry {
  orgId: string;
  actorUserId: string | null;
  action: string;
  targetType: string;
  targetId?: string | null;
  /** Never passwords, tokens, payment secrets or customer contact details. */
  details?: Record<string, unknown>;
}

export type AuditWriter = Queryable;
