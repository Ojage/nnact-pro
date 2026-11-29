// Per-device sync checkpoints and the health beacon. Devices report only to
// their own organization's server; nothing leaves the tenant (no phone-home).
import { desc, eq, sql } from "drizzle-orm";
import { syncDevices } from "@nnact/db";
import type { Database } from "@nnact/db";
import type { SyncDeviceHealthDTO } from "@nnact/shared";
import type { DeviceHealthInput, DeviceTouch } from "./devices.types.js";
export type { DeviceHealthInput, DeviceTouch } from "./devices.types.js";

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
const userOrNull = (id: string | null) => (id && UUID.test(id) ? id : null);

export async function touchDevice(database: Database, touch: DeviceTouch): Promise<void> {
  const now = new Date();
  const cursorPatch = touch.bucket && touch.cursor ? { [touch.bucket]: touch.cursor } : {};
  await database
    .insert(syncDevices)
    .values({
      orgId: touch.orgId,
      deviceId: touch.deviceId,
      userId: userOrNull(touch.userId),
      cursors: cursorPatch,
      ...(touch.kind === "push" ? { lastPushAt: now } : { lastPullAt: now }),
      lastSeenAt: now,
    })
    .onConflictDoUpdate({
      target: [syncDevices.orgId, syncDevices.deviceId],
      set: {
        userId: userOrNull(touch.userId),
        cursors: sql`${syncDevices.cursors} || ${JSON.stringify(cursorPatch)}::jsonb`,
        ...(touch.kind === "push" ? { lastPushAt: now } : { lastPullAt: now }),
        lastSeenAt: now,
      },
    });
}

export async function recordDeviceHealth(database: Database, input: DeviceHealthInput): Promise<void> {
  const values = {
    userId: userOrNull(input.userId),
    platform: input.platform ?? null,
    appVersion: input.appVersion ?? null,
    pendingOps: input.pendingOps,
    oldestPendingAt: input.oldestPendingAt ? new Date(input.oldestPendingAt) : null,
    deadLetterOps: input.deadLetterOps,
    conflictOps: input.conflictOps,
    lastSeenAt: new Date(),
  };
  await database
    .insert(syncDevices)
    .values({ orgId: input.orgId, deviceId: input.deviceId, ...values })
    .onConflictDoUpdate({ target: [syncDevices.orgId, syncDevices.deviceId], set: values });
}

export async function listDevices(database: Database, orgId: string): Promise<Array<SyncDeviceHealthDTO & { userId: string | null; lastSeenAt: string }>> {
  const rows = await database.select().from(syncDevices).where(eq(syncDevices.orgId, orgId)).orderBy(desc(syncDevices.lastSeenAt)).limit(500);
  return rows.map((row) => ({
    deviceId: row.deviceId,
    userId: row.userId,
    platform: row.platform ?? undefined,
    appVersion: row.appVersion ?? undefined,
    pendingOps: row.pendingOps,
    oldestPendingAt: row.oldestPendingAt?.toISOString() ?? null,
    deadLetterOps: row.deadLetterOps,
    conflictOps: row.conflictOps,
    lastPushAt: row.lastPushAt?.toISOString() ?? null,
    lastPullAt: row.lastPullAt?.toISOString() ?? null,
    lastSeenAt: row.lastSeenAt.toISOString(),
  }));
}
