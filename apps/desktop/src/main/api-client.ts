import type { SessionStore } from "./session-store.js";
import type { StoredSession } from "./session-store.types.js";
import type { ApiFailure } from "./api-client.types.js";

const REFRESH_EARLY_MS = 60_000;
const TIMEOUT_MS = 20_000;

/**
 * Calls the company's API as the signed-in person. Renews the short-lived
 * access token with the refresh token before it expires, and once more after
 * a 401. Throws ApiFailure; status 0 means offline, which callers treat as a
 * normal state rather than an error.
 */
export class ApiClient {
  private refreshing: Promise<StoredSession | null> | null = null;

  constructor(
    private readonly apiUrl: string,
    private readonly sessions: SessionStore,
    private readonly userAgent: string,
  ) {}

  async json<T>(path: string, init: RequestInit = {}): Promise<T> {
    const response = await this.send(path, init);
    return (await response.json()) as T;
  }

  /** The raw response, for callers that stream or proxy it. */
  async send(path: string, init: RequestInit = {}, retried = false): Promise<Response> {
    let session = this.sessions.load();
    if (!session) throw { status: 401, code: "SIGNED_OUT", message: "Signed out" } satisfies ApiFailure;
    if (session.accessExpiresAt - Date.now() < REFRESH_EARLY_MS) session = (await this.refresh()) ?? session;

    let response: Response;
    try {
      response = await fetch(new URL(path, this.apiUrl), {
        ...init,
        headers: {
          "content-type": "application/json",
          "user-agent": this.userAgent,
          ...(init.headers as Record<string, string> | undefined),
          authorization: `Bearer ${session.accessToken}`,
        },
        signal: init.signal ?? AbortSignal.timeout(TIMEOUT_MS),
      });
    } catch (error) {
      throw { status: 0, message: error instanceof Error ? error.message : "offline" } satisfies ApiFailure;
    }
    if (response.status === 401 && !retried && (await this.refresh())) return this.send(path, init, true);
    if (!response.ok) {
      const body = (await response.clone().json().catch(() => ({}))) as { code?: string; error?: string };
      throw { status: response.status, code: body.code, message: body.error ?? `HTTP ${response.status}` } satisfies ApiFailure;
    }
    return response;
  }

  /** One refresh at a time; a rejected refresh token signs the app out. */
  async refresh(): Promise<StoredSession | null> {
    this.refreshing ??= (async () => {
      const current = this.sessions.load();
      if (!current) return null;
      try {
        const response = await fetch(new URL("/api/auth/refresh", this.apiUrl), {
          method: "POST",
          headers: { "content-type": "application/json", "user-agent": this.userAgent },
          body: JSON.stringify({ refreshToken: current.refreshToken }),
          signal: AbortSignal.timeout(TIMEOUT_MS),
        });
        if (response.status === 401) {
          this.sessions.clear();
          return null;
        }
        if (!response.ok) return null;
        const body = (await response.json()) as { accessToken: string; refreshToken: string; expiresIn: number; environment: "production" | "sandbox"; orgId: string };
        const next: StoredSession = {
          ...current,
          accessToken: body.accessToken,
          refreshToken: body.refreshToken,
          accessExpiresAt: Date.now() + body.expiresIn * 1000,
          environment: body.environment,
          orgId: body.orgId,
        };
        this.sessions.save(next);
        return next;
      } catch {
        // Offline: keep the current tokens; the next call tries again.
        return null;
      } finally {
        this.refreshing = null;
      }
    })();
    return this.refreshing;
  }
}
