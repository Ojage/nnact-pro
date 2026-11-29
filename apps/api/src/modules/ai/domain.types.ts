import type { AiProviderId, AiSlot } from "@nnact/shared";

/** Runtime view of a stored provider config with the API key decrypted. */
export interface DecryptedProviderConfig {
  provider: AiProviderId;
  apiKey: string;
  baseUrl: string | null;
  timeoutMs: number;
  defaultTextModel: string | null;
  defaultImageModel: string | null;
  options: Record<string, unknown>;
}

export interface WallParts {
  year: number;
  month: number; // 1-12
  day: number; // 1-31
  dayName: string; // MON..SUN
  hour: number;
  minute: number;
}

export interface SlotSchedule {
  isoDate: string;
  slot: AiSlot;
  dueAt: Date;
}

// ── Normalized failure helpers ─────────────────────────────────────────────
export interface AiAttemptFailure {
  provider: AiProviderId;
  model: string;
  message: string;
  closed: boolean; // structural / auth — no value retrying a different provider
}
