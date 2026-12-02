import { createHash, randomBytes } from "node:crypto";
import { createServer, type IncomingMessage, type ServerResponse } from "node:http";
import type { AddressInfo } from "node:net";
import type { BrowserSignInOptions, BrowserSignInResult, TokenResponse } from "./browser-sign-in.types.js";

const FIVE_MINUTES = 5 * 60 * 1000;

function base64url(bytes: Buffer): string {
  return bytes.toString("base64url");
}

/** A fresh PKCE pair: a 64-character verifier and its S256 challenge. */
export function createPkcePair(): { verifier: string; challenge: string } {
  const verifier = base64url(randomBytes(48));
  return { verifier, challenge: base64url(createHash("sha256").update(verifier).digest()) };
}

/** The small page the browser shows after handing the code back to the app. */
function callbackPage(title: string, body: string): string {
  return `<!doctype html><html lang="en"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1">
<title>${title} · NNACT Pro</title>
<style>body{margin:0;min-height:100vh;display:grid;place-items:center;background:#fbf6ea;font:15px/1.6 system-ui,-apple-system,"Segoe UI",sans-serif;color:#151515}
main{max-width:420px;margin:24px;padding:32px;background:#fff;border:1px solid #e7e4dc;border-radius:18px}h1{font-size:20px;margin:0 0 8px}p{margin:0;color:#5f5f5f}
.mark{width:28px;height:28px;border-radius:8px;background:#ffd400;margin-bottom:18px}</style></head>
<body><main><div class="mark"></div><h1>${title}</h1><p>${body}</p></main></body></html>`;
}

/**
 * Signs the app in through the person's browser (RFC 8252: loopback redirect
 * with PKCE, as Claude Code, Postman and the GitHub CLI do).
 *
 * 1. Listen on 127.0.0.1 on a random free port.
 * 2. Open the browser on the console's /desktop/authorize with the challenge.
 * 3. The person approves there; the browser returns to /callback with a code.
 * 4. Exchange the code and the verifier for this app's own tokens.
 *
 * SECURITY: the state value ties the callback to this attempt, the verifier
 * never leaves the app, and the listener closes after one callback.
 */
export async function signInWithBrowser(options: BrowserSignInOptions): Promise<BrowserSignInResult> {
  const { verifier, challenge } = createPkcePair();
  const state = base64url(randomBytes(24));

  const server = createServer();
  await new Promise<void>((resolve, reject) => {
    server.once("error", reject);
    server.listen(0, "127.0.0.1", () => resolve());
  });
  const port = (server.address() as AddressInfo).port;
  const redirectUri = `http://127.0.0.1:${port}/callback`;

  let pendingResponse: ServerResponse | null = null;
  let timer: NodeJS.Timeout | undefined;
  let abort: (() => void) | undefined;
  const outcome = await new Promise<{ code: string } | { error: BrowserSignInResult & { ok: false } }>((resolve) => {
    timer = setTimeout(() => resolve({ error: { ok: false, reason: "timeout" } }), options.timeoutMs ?? FIVE_MINUTES);
    abort = () => resolve({ error: { ok: false, reason: "cancelled" } });
    options.signal?.addEventListener("abort", abort, { once: true });

    server.on("request", (req: IncomingMessage, res: ServerResponse) => {
      const url = new URL(req.url ?? "/", redirectUri);
      if (url.pathname !== "/callback") {
        res.writeHead(404).end();
        return;
      }
      // A callback for another attempt (or a forged one) is ignored, not fatal.
      if (url.searchParams.get("state") !== state || pendingResponse) {
        respond(res, 400, "That link has expired", "Start signing in again from the NNACT Pro app.");
        return;
      }
      const code = url.searchParams.get("code");
      if (!code) {
        respond(res, 200, "Sign-in cancelled", "Nothing was shared. You can close this tab.");
        resolve({ error: { ok: false, reason: "declined" } });
        return;
      }
      // WHY: the tab answers only after the exchange, so it never claims success that didn't happen.
      pendingResponse = res;
      resolve({ code });
    });

    const authorize = new URL("/desktop/authorize", options.webUrl);
    authorize.searchParams.set("code_challenge", challenge);
    authorize.searchParams.set("code_challenge_method", "S256");
    authorize.searchParams.set("redirect_uri", redirectUri);
    authorize.searchParams.set("state", state);
    authorize.searchParams.set("device_name", options.deviceName);
    authorize.searchParams.set("platform", options.platform);
    void options.openExternal(authorize.toString()).catch(() => resolve({ error: { ok: false, reason: "cancelled" } }));
  });

  // Every way out (callback, timeout, cancel) releases the timer and the listener.
  clearTimeout(timer);
  if (abort) options.signal?.removeEventListener("abort", abort);
  const result = "error" in outcome ? outcome.error : await exchange(options, outcome.code, verifier, redirectUri);
  if (pendingResponse) {
    if (result.ok) respond(pendingResponse, 200, "You're signed in", "Return to the NNACT Pro app. You can close this tab.");
    else respond(pendingResponse, 200, "We couldn't finish signing in", "Go back to the NNACT Pro app and try again.");
  }
  server.closeAllConnections();
  server.close();
  return result;
}

function respond(res: ServerResponse, status: number, title: string, body: string): void {
  res.writeHead(status, { "content-type": "text/html; charset=utf-8", "cache-control": "no-store" }).end(callbackPage(title, body));
}

/** Trades the code and the verifier for this app's own tokens. */
async function exchange(options: BrowserSignInOptions, code: string, verifier: string, redirectUri: string): Promise<BrowserSignInResult> {
  let response: Response;
  try {
    response = await fetch(new URL("/api/desktop/tokens", options.apiUrl), {
      method: "POST",
      headers: { "content-type": "application/json", "user-agent": `NNACT Pro Desktop (${options.deviceName})` },
      body: JSON.stringify({ code, codeVerifier: verifier, redirectUri }),
      signal: AbortSignal.timeout(20_000),
    });
  } catch {
    return { ok: false, reason: "offline" };
  }
  if (!response.ok) return { ok: false, reason: "exchange_failed" };
  const tokens = (await response.json()) as TokenResponse;
  return {
    ok: true,
    session: {
      accessToken: tokens.accessToken,
      refreshToken: tokens.refreshToken,
      accessExpiresAt: Date.now() + tokens.expiresIn * 1000,
      userId: tokens.user.id,
      orgId: tokens.orgId,
      role: tokens.user.role,
      name: tokens.user.name,
      environment: tokens.environment,
    },
  };
}
