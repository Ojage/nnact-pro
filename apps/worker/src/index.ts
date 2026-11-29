// NNACT Pro background worker: materializes due recurring jobs and sends
// appointment reminders. Polling-based (no BullMQ dependency yet) — a tick runs
// every WORKER_INTERVAL_MS. ponytail: polling is fine at this cadence; the
// upgrade path is BullMQ + Redis (already in the infra) when volume demands it.
import { and, eq, lte, gte } from "drizzle-orm";
import { createServer } from "node:http";
import { db, recurringJobs, jobs, appointments, branches } from "@nnact/db";
import { catchUp } from "@nnact/shared";
import {
  WorkerDrainTracker,
  maintenanceReaderFromEnvironment,
} from "../../api/src/platform/operations/maintenance.ts";
import { retryDueDeliveries } from "../../api/src/modules/plugins/application/retry.ts";
import { notify } from "./notify.ts";
import { PublicationWorker } from "../../api/src/modules/marketing/publishing/application/worker.ts";
import { defaultRegistry } from "../../api/src/modules/marketing/publishing/registry.ts";
import { DbMediaProvider } from "../../api/src/modules/marketing/publishing/infra/media.ts";
import { createAutomationEngine } from "../../api/src/modules/ai/engine.ts";
import { aiContentAutomation } from "@nnact/db";

const INTERVAL = Number(process.env.WORKER_INTERVAL_MS ?? 60_000);
const STATUS_PORT = Number(process.env.WORKER_STATUS_PORT ?? 3020);
const drain = new WorkerDrainTracker(maintenanceReaderFromEnvironment());

async function materializeRecurring(now: Date) {
  const due = await db
    .select()
    .from(recurringJobs)
    .where(and(eq(recurringJobs.active, true), lte(recurringJobs.nextRunAt, now)));
  for (const tpl of due) {
    const { due: count, next } = catchUp(tpl.nextRunAt, tpl.intervalDays, now);
    const [branch] = await db
      .select({ id: branches.id })
      .from(branches)
      .where(and(eq(branches.orgId, tpl.orgId), eq(branches.isDefault, true)))
      .limit(1);
    if (!branch) continue;
    for (let i = 0; i < count; i++) {
      await db.insert(jobs).values({
        orgId: tpl.orgId,
        branchId: branch.id,
        customerId: tpl.customerId,
        title: tpl.title,
        status: "lead",
      });
    }
    await db.update(recurringJobs).set({ nextRunAt: next }).where(eq(recurringJobs.id, tpl.id));
    if (count > 0) console.log(`[worker] recurring "${tpl.title}": materialized ${count} job(s)`);
  }
}

async function sendReminders(now: Date) {
  // Appointments starting in the next 24h. (A reminded_at column would dedupe
  // in production; omitted here to keep the migration small.)
  const soon = new Date(now.getTime() + 24 * 3_600_000);
  const upcoming = await db
    .select()
    .from(appointments)
    .where(and(gte(appointments.startsAt, now), lte(appointments.startsAt, soon)));
  for (const a of upcoming) {
    await notify("Upcoming appointment", `Job ${a.jobId.slice(0, 8)} at ${a.startsAt.toISOString()}`);
  }
}

async function processPublications(now: Date) {
  const publicApiBase = (process.env.PUBLIC_API_URL ?? process.env.PUBLIC_WEB_URL ?? "http://localhost:3003").replace(/\/$/, "");
  const worker = new PublicationWorker({
    registry: defaultRegistry(),
    media: new DbMediaProvider({ publicApiBaseUrl: publicApiBase }),
  });
  const summary = await worker.sweep(now);
  if (summary.processed > 0 || summary.promoted > 0) {
    console.log(`[worker] publications: ${summary.processed} processed (${summary.succeeded} ok, ${summary.failed} failed), ${summary.promoted} scheduled promoted`);
  }
}

async function runAiAutomation(now: Date) {
  if (process.env.AI_AUTOMATION_ENABLED === "false") return;
  const engine = createAutomationEngine();
  const orgs = await db.select({ orgId: aiContentAutomation.orgId }).from(aiContentAutomation).where(eq(aiContentAutomation.enabled, true));
  for (const { orgId } of orgs) {
    try {
      const { executedCount } = await engine.runDueSlots(orgId);
      if (executedCount > 0) console.log(`[worker] ai automation: ${executedCount} slot(s) executed for ${orgId.slice(0, 8)}`);
    } catch (e) {
      console.error(`[worker] ai automation error for ${orgId.slice(0, 8)}: ${(e as Error).message}`);
    }
  }
}

async function tick() {
  const finish = drain.begin();
  if (!finish) return;
  const now = new Date();
  try {
    await materializeRecurring(now);
    await sendReminders(now);
    const r = await retryDueDeliveries(now);
    if (r.due > 0) console.log(`[worker] webhook retries: ${r.delivered} delivered, ${r.dead} dead of ${r.due} due`);
    await processPublications(now);
    await runAiAutomation(now);
  } catch (e) {
    console.error(`[worker] tick error: ${(e as Error).message}`);
  } finally {
    finish();
  }
}

if (!Number.isInteger(STATUS_PORT) || STATUS_PORT < 1 || STATUS_PORT > 65_535) {
  throw new Error("WORKER_STATUS_PORT must be an integer from 1 to 65535");
}
createServer((request, response) => {
  if (request.method !== "GET" || request.url !== "/internal/drain") {
    response.writeHead(404).end();
    return;
  }
  const body = JSON.stringify(drain.status());
  response.writeHead(200, {
    "cache-control": "no-store",
    "content-length": Buffer.byteLength(body),
    "content-type": "application/json; charset=utf-8",
  });
  response.end(body);
}).listen(STATUS_PORT, "0.0.0.0");

console.log(`[worker] started, interval ${INTERVAL}ms`);
await tick();
setInterval(() => void tick(), INTERVAL);
