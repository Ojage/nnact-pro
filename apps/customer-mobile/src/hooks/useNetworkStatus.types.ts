import type { NetworkSnapshot } from "../net/http";
import type { PendingSummary } from "../net/outbox";

export interface NetworkStatusResult {
  state: NetworkSnapshot["state"];
  online: boolean;
  degraded: boolean;
  pending: PendingSummary;
  syncing: boolean;
  retry: () => Promise<void>;
  retryManual: () => Promise<void>;
  dismiss: () => Promise<void>;
}
