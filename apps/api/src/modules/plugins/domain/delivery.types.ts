export interface DeliveryParams {
  transform: string;
  kind: string;
  orgId: string;
  payload: Record<string, unknown>;
  secret: string;
}

export interface AttemptResult {
  ok: boolean;
  status: number | null; // null = transport error (timeout/DNS/refused), no HTTP response
  error: string | null;
}
