import { randomBytes } from "node:crypto";
import { and, eq, gt, isNull, lt } from "drizzle-orm";
import { db, desktopAuthorizations } from "@nnact/db";
import { challengeFor, hashCode } from "../domain/pkce.js";
import type { NewAuthorization, RedeemRequest, RedeemResult } from "./authorizations.types.js";

/** A code is good for five minutes and one exchange. */
export const AUTHORIZATION_TTL_MS = 5 * 60 * 1000;

/** Stores a one-time code (hashed) for an approved desktop app and returns the code. */
export async function createAuthorization(input: NewAuthorization): Promise<string> {
  const code = randomBytes(32).toString("base64url");
  await db.insert(desktopAuthorizations).values({
    userId: input.userId,
    codeHash: hashCode(code),
    codeChallenge: input.codeChallenge,
    redirectUri: input.redirectUri,
    deviceName: input.deviceName,
    platform: input.platform,
    expiresAt: new Date(Date.now() + AUTHORIZATION_TTL_MS),
  });
  // Housekeeping: codes are worthless after expiry.
  await db.delete(desktopAuthorizations).where(lt(desktopAuthorizations.expiresAt, new Date(Date.now() - AUTHORIZATION_TTL_MS)));
  return code;
}

/**
 * Exchanges a code exactly once. The code must be unexpired and unused, the
 * redirect address must match the one approved, and the verifier must hash to
 * the stored challenge (PKCE), so a code intercepted on its way to the app is
 * useless to anyone else. Every failure reads the same to the caller.
 */
export async function redeemAuthorization(input: RedeemRequest): Promise<RedeemResult> {
  const challenge = challengeFor(input.codeVerifier);
  if (!challenge) return { ok: false, reason: "invalid_grant" };
  // SECURITY: claim the row atomically so two concurrent exchanges cannot both succeed.
  const [row] = await db
    .update(desktopAuthorizations)
    .set({ usedAt: new Date() })
    .where(
      and(
        eq(desktopAuthorizations.codeHash, hashCode(input.code)),
        isNull(desktopAuthorizations.usedAt),
        gt(desktopAuthorizations.expiresAt, new Date()),
      ),
    )
    .returning();
  if (!row || row.redirectUri !== input.redirectUri || row.codeChallenge !== challenge) {
    return { ok: false, reason: "invalid_grant" };
  }
  return { ok: true, userId: row.userId, deviceName: row.deviceName, platform: row.platform };
}
