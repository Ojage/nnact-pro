import { createHash } from "node:crypto";

/** PKCE S256 challenges are 43 BASE64URL characters (a SHA-256 digest). */
const CHALLENGE = /^[A-Za-z0-9_-]{43}$/;
/** RFC 7636: verifiers are 43 to 128 unreserved characters. */
const VERIFIER = /^[A-Za-z0-9._~-]{43,128}$/;

export function isValidChallenge(challenge: string): boolean {
  return CHALLENGE.test(challenge);
}

/** BASE64URL(SHA-256(verifier)), the S256 transform of RFC 7636. */
export function challengeFor(verifier: string): string | null {
  if (!VERIFIER.test(verifier)) return null;
  return createHash("sha256").update(verifier).digest("base64url");
}

/**
 * The app listens on the IPv4 loopback address only (RFC 8252 section 7.3):
 * `http://127.0.0.1:<port>/callback`. Anything else could hand the code to
 * another machine or site.
 */
export function isLoopbackRedirect(uri: string): boolean {
  try {
    const url = new URL(uri);
    const port = Number(url.port);
    return (
      url.protocol === "http:" &&
      url.hostname === "127.0.0.1" &&
      Number.isInteger(port) &&
      port >= 1024 &&
      port <= 65535 &&
      url.pathname === "/callback" &&
      !url.search &&
      !url.hash &&
      !url.username &&
      !url.password
    );
  } catch {
    return false;
  }
}

export function hashCode(code: string): string {
  return createHash("sha256").update(code).digest("hex");
}
