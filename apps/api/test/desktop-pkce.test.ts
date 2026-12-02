import assert from "node:assert/strict";
import test from "node:test";
import { challengeFor, isLoopbackRedirect, isValidChallenge } from "../src/modules/desktop/domain/pkce.js";

test("the S256 challenge matches RFC 7636's worked example", () => {
  // RFC 7636 appendix B.
  assert.equal(challengeFor("dBjftJeZ4CVP-mB92K27uhbUJU1p1r_wW1gFWFOEjXk"), "E9Melhoa2OwvFrEMTJguCHaoeK1t8URWbuGJSstw-cM");
  assert.equal(isValidChallenge("E9Melhoa2OwvFrEMTJguCHaoeK1t8URWbuGJSstw-cM"), true);
});

test("short or malformed verifiers and challenges are refused", () => {
  assert.equal(challengeFor("too-short"), null);
  assert.equal(challengeFor("x".repeat(129)), null);
  assert.equal(challengeFor("has spaces in it which are not allowed at all, no way"), null);
  assert.equal(isValidChallenge("plain-text-challenge"), false);
});

test("only this computer's loopback callback can receive a code", () => {
  assert.equal(isLoopbackRedirect("http://127.0.0.1:53682/callback"), true);
  for (const uri of [
    "http://localhost:53682/callback",
    "https://127.0.0.1:53682/callback",
    "http://127.0.0.1/callback",
    "http://127.0.0.1:80/callback",
    "http://127.0.0.1:53682/other",
    "http://127.0.0.1:53682/callback?next=https://evil.example",
    "http://user:pass@127.0.0.1:53682/callback",
    "http://192.168.1.10:53682/callback",
    "http://evil.example/callback",
    "nnactpro://callback",
    "not a url",
  ]) {
    assert.equal(isLoopbackRedirect(uri), false, uri);
  }
});
