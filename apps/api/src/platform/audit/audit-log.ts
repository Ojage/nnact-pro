// Audit trail for sensitive actions. Write it in the same transaction as the
// change it records, so the trail and the data never disagree.
import { auditEvents, db } from "@nnact/db";
import type { AuditEntry, AuditWriter } from "./audit-log.types.js";
export type { AuditEntry } from "./audit-log.types.js";

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
const SECRET_KEYS = /password|token|secret|otp|code|pin|card|phone|email/i;

/** Drops keys that could carry a secret or contact detail. */
export function redactAuditDetails(details: Record<string, unknown> = {}): Record<string, unknown> {
  const out: Record<string, unknown> = {};
  for (const [key, value] of Object.entries(details)) {
    if (SECRET_KEYS.test(key)) continue;
    out[key] = value;
  }
  return out;
}

export async function recordAudit(entry: AuditEntry, writer: AuditWriter = db): Promise<void> {
  await writer.insert(auditEvents).values({
    orgId: entry.orgId,
    actorUserId: entry.actorUserId && UUID.test(entry.actorUserId) ? entry.actorUserId : null,
    action: entry.action,
    targetType: entry.targetType,
    targetId: entry.targetId ?? null,
    details: redactAuditDetails(entry.details),
  });
}
