import assert from "node:assert/strict";
import { mkdtempSync, readFileSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import test from "node:test";
import { SessionStore } from "../src/main/session-store.js";
import type { Encryptor, StoredSession } from "../src/main/session-store.types.js";

const session: StoredSession = { accessToken: "a", refreshToken: "secret-refresh", accessExpiresAt: 1, userId: "u", orgId: "o", role: "owner", name: "Ada", environment: "production" };

function encryptor(available: boolean): Encryptor {
  return {
    isEncryptionAvailable: () => available,
    encryptString: (plain) => Buffer.from(plain, "utf8").reverse(),
    decryptString: (encrypted) => Buffer.from(encrypted).reverse().toString("utf8"),
  };
}

test("sessions are stored encrypted and survive a restart", () => {
  const dir = mkdtempSync(join(tmpdir(), "nnact-session-"));
  try {
    new SessionStore(dir, encryptor(true)).save(session);
    assert.ok(!readFileSync(join(dir, "session.bin"), "utf8").includes("secret-refresh"));
    assert.deepEqual(new SessionStore(dir, encryptor(true)).load(), session);
  } finally {
    rmSync(dir, { recursive: true, force: true });
  }
});

test("without OS encryption the session stays in memory and is never written", () => {
  const dir = mkdtempSync(join(tmpdir(), "nnact-session-"));
  try {
    const store = new SessionStore(dir, encryptor(false));
    store.save(session);
    assert.deepEqual(store.load(), session);
    assert.equal(new SessionStore(dir, encryptor(false)).load(), null);
  } finally {
    rmSync(dir, { recursive: true, force: true });
  }
});
