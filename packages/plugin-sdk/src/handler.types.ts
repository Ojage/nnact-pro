import type { PluginEventEnvelope } from "./events.js";

export interface WebhookHandlerOptions {
  /** The install's webhook signing secret (whsec_…). */
  secret: string;
  /** Your handler. Throwing yields a 500 so OFP records the delivery as failed. */
  onEvent: (event: PluginEventEnvelope) => void | Promise<void>;
  /** Replay tolerance in ms (default 5 min). 0 disables the time check. */
  toleranceMs?: number;
}

export interface WebhookResult {
  ok: boolean;
  status: number;
  error?: string;
}
