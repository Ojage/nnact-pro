import assert from "node:assert/strict";
import { createHash } from "node:crypto";
import { createServer, type Server } from "node:http";
import type { AddressInfo } from "node:net";
import test, { after, before } from "node:test";
import { signInWithBrowser } from "../src/auth/browser-sign-in.js";

/** A stand-in API: issues a code for a challenge and checks the verifier on exchange, as the real one does. */
let api: Server;
let apiUrl = "";
const issued = new Map<string, { challenge: string; redirectUri: string }>();

before(async () => {
  api = createServer((req, res) => {
    let raw = "";
    req.on("data", (chunk) => (raw += chunk));
    req.on("end", () => {
      const body = JSON.parse(raw || "{}") as { code: string; codeVerifier: string; redirectUri: string };
      const grant = issued.get(body.code);
      issued.delete(body.code);
      const challenge = createHash("sha256").update(body.codeVerifier ?? "").digest("base64url");
      if (req.url !== "/api/desktop/tokens" || !grant || grant.challenge !== challenge || grant.redirectUri !== body.redirectUri) {
        res.writeHead(400, { "content-type": "application/json" }).end(JSON.stringify({ error: "invalid_grant" }));
        return;
      }
      res.writeHead(200, { "content-type": "application/json" }).end(
        JSON.stringify({ accessToken: "access", refreshToken: "refresh", expiresIn: 900, orgId: "org-1", environment: "production", user: { id: "user-1", name: "Ada Obi", role: "owner" } }),
      );
    });
  });
  await new Promise<void>((resolve) => api.listen(0, "127.0.0.1", resolve));
  apiUrl = `http://127.0.0.1:${(api.address() as AddressInfo).port}`;
});

after(() => api.close());

/** Plays the browser: reads the authorize URL, then visits the loopback callback. */
const visits: Promise<void>[] = [];

/** Waits for the fake browser to finish reading its page. */
async function browserDone(): Promise<void> {
  await Promise.all(visits.splice(0));
}

function browser(behaviour: "approve" | "decline" | "wrong-state" | "foreign-code", pages: string[]) {
  return async (url: string) => {
    visits.push(visit(url));
  };
  async function visit(url: string): Promise<void> {
    const authorize = new URL(url);
    assert.equal(authorize.pathname, "/desktop/authorize");
    assert.equal(authorize.searchParams.get("code_challenge_method"), "S256");
    const redirectUri = authorize.searchParams.get("redirect_uri") ?? "";
    assert.match(redirectUri, /^http:\/\/127\.0\.0\.1:\d+\/callback$/);
    const callback = new URL(redirectUri);
    callback.searchParams.set("state", behaviour === "wrong-state" ? "someone-elses-state" : (authorize.searchParams.get("state") ?? ""));
    if (behaviour === "decline") callback.searchParams.set("error", "access_denied");
    else {
      const code = `code-${Math.random()}`;
      const challenge = behaviour === "foreign-code" ? "E9Melhoa2OwvFrEMTJguCHaoeK1t8URWbuGJSstw-cM" : (authorize.searchParams.get("code_challenge") ?? "");
      issued.set(code, { challenge, redirectUri });
      callback.searchParams.set("code", code);
    }
    const page = await fetch(callback);
    pages.push(`${page.status} ${(await page.text()).match(/<h1>(.*?)<\/h1>/)?.[1] ?? ""}`);
  }
}

const base = { webUrl: "http://console.test", deviceName: "Front desk", platform: "linux" as const };

test("approving in the browser signs the app in with its own tokens", async () => {
  const pages: string[] = [];
  const result = await signInWithBrowser({ ...base, apiUrl, openExternal: browser("approve", pages) });
  assert.equal(result.ok, true);
  if (result.ok) {
    assert.equal(result.session.refreshToken, "refresh");
    assert.equal(result.session.name, "Ada Obi");
    assert.ok(result.session.accessExpiresAt > Date.now());
  }
  await browserDone();
  assert.deepEqual(pages, ["200 You're signed in"]);
});

test("cancelling in the browser shares nothing", async () => {
  const pages: string[] = [];
  const result = await signInWithBrowser({ ...base, apiUrl, openExternal: browser("decline", pages) });
  assert.deepEqual(result, { ok: false, reason: "declined" });
  await browserDone();
  assert.deepEqual(pages, ["200 Sign-in cancelled"]);
});

test("a code approved for another challenge is refused, and the tab says so", async () => {
  const pages: string[] = [];
  const result = await signInWithBrowser({ ...base, apiUrl, openExternal: browser("foreign-code", pages) });
  assert.deepEqual(result, { ok: false, reason: "exchange_failed" });
  await browserDone();
  assert.deepEqual(pages, ["200 We couldn't finish signing in"]);
});

test("a callback with someone else's state is ignored", async () => {
  const pages: string[] = [];
  const result = await signInWithBrowser({ ...base, apiUrl, timeoutMs: 300, openExternal: browser("wrong-state", pages) });
  assert.deepEqual(result, { ok: false, reason: "timeout" });
  await browserDone();
  assert.deepEqual(pages, ["400 That link has expired"]);
});

test("the person can cancel from the app while the browser is open", async () => {
  const controller = new AbortController();
  const pending = signInWithBrowser({ ...base, apiUrl, signal: controller.signal, openExternal: async () => controller.abort() });
  assert.deepEqual(await pending, { ok: false, reason: "cancelled" });
});
