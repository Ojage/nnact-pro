// ── Outbox reader for the worker ──
export interface OutboxRow {
  id: string;
  orgId: string;
  publicationId: string;
  eventType: string;
  status: string;
}
