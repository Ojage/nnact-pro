import { useCallback, useEffect, useRef, useState } from "react";
import {
  apiFetch,
  getNetworkStatus,
  networkProbe,
  subscribeNetworkStatus,
  type NetworkSnapshot,
} from "../net/http";
import { loadCustomerSession } from "../auth-storage";
import {
  clearOutbox,
  getPendingSummary,
  loadOutbox,
  replayOutbox,
  retryManualOperations,
  subscribeOutbox,
  type OutboxSender,
  type PendingSummary,
  type QueuedWrite,
} from "../net/outbox";

const PROBE_INTERVAL_MS = 15_000;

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

export function useNetworkStatus(): NetworkStatusResult {
  const [snapshot, setSnapshot] = useState<NetworkSnapshot>(() => getNetworkStatus());
  const [pending, setPending] = useState<PendingSummary>(() => getPendingSummary());
  const [syncing, setSyncing] = useState(false);
  const syncingRef = useRef(false);
  const previousOnline = useRef(snapshot.online);
  const mounted = useRef(false);

  const sendQueued = useCallback<OutboxSender>(async (operation: QueuedWrite) => {
    let headers = operation.headers;
    if (operation.auth) {
      const session = await loadCustomerSession();
      if (!session) throw new Error("session_expired");
      headers = { ...headers, authorization: `Bearer ${session.accessToken}` };
    }
    await apiFetch(operation.path, {
      method: operation.method,
      body: operation.body,
      headers,
      idempotencyKey: operation.idempotencyKey,
      baseUrl: operation.baseUrl,
      retries: false,
    });
  }, []);

  const retry = useCallback(async () => {
    if (syncingRef.current) return;
    syncingRef.current = true;
    setSyncing(true);
    try {
      const online = await networkProbe();
      if (online) await replayOutbox(sendQueued);
    } finally {
      syncingRef.current = false;
      setSyncing(false);
      setPending(getPendingSummary());
    }
  }, [sendQueued]);

  const retryManual = useCallback(async () => {
    if (syncingRef.current) return;
    syncingRef.current = true;
    setSyncing(true);
    try {
      const online = await networkProbe();
      if (online) await retryManualOperations(sendQueued);
    } finally {
      syncingRef.current = false;
      setSyncing(false);
      setPending(getPendingSummary());
    }
  }, [sendQueued]);

  const dismiss = useCallback(async () => {
    await clearOutbox();
    setPending(getPendingSummary());
  }, []);

  useEffect(() => {
    let active = true;
    void loadOutbox().then(() => {
      if (active) setPending(getPendingSummary());
    });
    const unsubscribeNetwork = subscribeNetworkStatus(setSnapshot);
    const unsubscribeOutbox = subscribeOutbox(() => setPending(getPendingSummary()));
    return () => {
      active = false;
      unsubscribeNetwork();
      unsubscribeOutbox();
    };
  }, []);

  useEffect(() => {
    const justReconnected = !previousOnline.current && snapshot.online;
    previousOnline.current = snapshot.online;
    if (!snapshot.online) return;
    if (!justReconnected && mounted.current) return;
    mounted.current = true;
    if (getPendingSummary().replayable > 0) void retry();
  }, [snapshot.online, retry]);

  useEffect(() => {
    if (snapshot.online) return;
    const timer = setInterval(() => {
      void networkProbe();
    }, PROBE_INTERVAL_MS);
    return () => clearInterval(timer);
  }, [snapshot.online]);

  return {
    state: snapshot.state,
    online: snapshot.online,
    degraded: snapshot.degraded,
    pending,
    syncing,
    retry,
    retryManual,
    dismiss,
  };
}
