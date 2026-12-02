import type { StoredSession } from "../main/session-store.types.js";

export interface BrowserSignInOptions {
  webUrl: string;
  apiUrl: string;
  deviceName: string;
  platform: "windows" | "linux" | "macos";
  /** Opens a URL in the person's default browser (Electron shell.openExternal). */
  openExternal: (url: string) => Promise<void>;
  /** How long to wait for the browser, in ms. */
  timeoutMs?: number;
  signal?: AbortSignal;
}

export type BrowserSignInResult =
  | { ok: true; session: StoredSession }
  | { ok: false; reason: "cancelled" | "declined" | "timeout" | "exchange_failed" | "offline" };

/** The fields of POST /api/desktop/tokens the app keeps. */
export interface TokenResponse {
  accessToken: string;
  refreshToken: string;
  expiresIn: number;
  orgId: string;
  environment: "production" | "sandbox";
  user: { id: string; name: string; role: string };
}
