export interface Actor {
  orgId: string;
  userId: string;
  name: string | null;
}

export type RetryResult = { ok: true; runId: string } | { ok: false; status: 404 | 409; error: string };
