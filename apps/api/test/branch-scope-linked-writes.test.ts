import assert from "node:assert/strict";
import { after, before, describe, mock, test } from "node:test";
import { and, eq } from "drizzle-orm";
import { closeDb, db, jobs } from "@nnact/db";
import type { Database } from "@nnact/db";

process.env.NODE_ENV = "test";

const ORG = "11111111-1111-4111-8111-111111111111";
const BRANCH = "22222222-2222-4222-8222-222222222222";
const USER = "33333333-3333-4333-8333-333333333333";
const JOB = "44444444-4444-4444-8444-444444444444";
const EQUIPMENT = "55555555-5555-4555-8555-555555555555";
const CUSTOMER = "66666666-6666-4666-8666-666666666666";
const PHOTO = "77777777-7777-4777-8777-777777777777";
const SYNC_LINE_1 = "88888888-8888-4888-8888-888888888888";
const SYNC_LINE_2 = "99999999-9999-4999-8999-999999999999";
const SYNC_ORG = "org-sync";

const photoRecord = {
  id: PHOTO,
  orgId: ORG,
  jobId: JOB,
  objectKey: `ofp/${ORG}/${PHOTO}`,
  contentType: "image/jpeg",
  fileName: "photo.jpg",
  fileSize: 5,
  uploadedAt: new Date(),
  createdAt: new Date(),
};

const mockSavePhoto = mock.fn(async () => photoRecord);
const mockGetPhotoFile = mock.fn(async () => ({ record: photoRecord, buffer: Buffer.from("photo-bytes") }));
const mockListJobPhotos = mock.fn(async () => [] as typeof photoRecord[]);

mock.module("../src/modules/jobs/adapters/db/job-media.js", {
  namedExports: {
    savePhoto: mockSavePhoto,
    getPhotoFile: mockGetPhotoFile,
    listJobPhotos: mockListJobPhotos,
    saveOrgLogo: mock.fn(async () => ({ contentType: "image/png", fileSize: 1 })),
    getOrgLogo: mock.fn(async () => null),
    deleteOrgLogo: mock.fn(async () => undefined),
    saveOrgSignature: mock.fn(async () => ({ contentType: "image/png", fileSize: 1 })),
    getOrgSignature: mock.fn(async () => null),
    deleteOrgSignature: mock.fn(async () => undefined),
    saveOrgStamp: mock.fn(async () => ({ contentType: "image/png", fileSize: 1 })),
    getOrgStamp: mock.fn(async () => null),
    deleteOrgStamp: mock.fn(async () => undefined),
    saveUserAvatar: mock.fn(async () => ({ contentType: "image/png", fileSize: 1 })),
    getUserAvatar: mock.fn(async () => null),
    deleteUserAvatar: mock.fn(async () => undefined),
  },
});

const mockCanAccessJob = mock.fn(async () => true);
mock.module("../src/platform/tenancy/job-access.js", {
  namedExports: { canAccessJob: mockCanAccessJob },
});

const mockSafeEmitActivity = mock.fn(async () => undefined);
mock.module("../src/platform/audit/activities.js", {
  namedExports: { safeEmitActivity: mockSafeEmitActivity },
});

const mockResolveBranchScope = mock.fn(async () => ({
  orgId: ORG,
  branchId: BRANCH,
  branchPublicId: "branch-1",
  branchName: "Branch One",
  userId: USER,
  role: "owner",
}));
mock.module("../src/platform/tenancy/branch-scope.js", {
  namedExports: {
    resolveBranchScope: mockResolveBranchScope,
    requestedBranchFromQuery: (request: { query?: unknown }) => {
      const query = request.query as { branch?: unknown } | undefined;
      return typeof query?.branch === "string" && query.branch.trim() ? query.branch.trim() : null;
    },
    defaultBranchIdForOrg: async () => BRANCH,
    branchJobWhere: (scope: { orgId: string; branchId: string }) =>
      and(eq(jobs.orgId, scope.orgId), eq(jobs.branchId, scope.branchId)),
    jobsInBranchSubquery: (scope: { orgId: string; branchId: string }) =>
      db.select({ id: jobs.id }).from(jobs).where(and(eq(jobs.orgId, scope.orgId), eq(jobs.branchId, scope.branchId))),
  },
});

const { buildServer } = await import("../src/server.js");
const { applyOps } = await import("../src/modules/sync/application/executor.js");

const app = buildServer();
const session = (role = "owner") => ({
  authorization: `Bearer ${app.jwt.sign({ aud: "staff", userId: USER, orgId: ORG, role })}`,
});

function multipartBody(boundary: string): string {
  return [
    `--${boundary}`,
    'Content-Disposition: form-data; name="file"; filename="photo.jpg"',
    "Content-Type: image/jpeg",
    "",
    "bytes",
    `--${boundary}--`,
  ].join("\r\n");
}

function lastAccessArguments(): unknown[] | undefined {
  const calls = mockCanAccessJob.mock.calls;
  return calls[calls.length - 1]?.arguments;
}

function sqlText(value: unknown): string {
  if (typeof value === "string") return value;
  if (Array.isArray(value)) return value.map(sqlText).join(" ");
  if (value && typeof value === "object") {
    const record = value as { queryChunks?: unknown[]; value?: unknown };
    if (Array.isArray(record.queryChunks)) return record.queryChunks.map(sqlText).join(" ");
    if ("value" in record) return String(record.value);
  }
  return "";
}

function buildSyncDb(scopeExists: boolean) {
  const writes: Array<{ kind: "update" | "delete"; where: unknown }> = [];
  const versions = new Map([
    [SYNC_LINE_1, 1],
    [SYNC_LINE_2, 1],
  ]);

  const execute = async (fragment: unknown) => {
    const text = sqlText(fragment);
    const chunks = (fragment as { queryChunks?: unknown[] } | undefined)?.queryChunks ?? [];
    let entityId = "";
    for (let i = chunks.length - 1; i >= 0; i--) {
      const chunk = chunks[i] as { value?: unknown } | string;
      const value = typeof chunk === "string" ? chunk : chunk?.value;
      if (typeof value === "string" && /^[0-9a-f-]{36}$/i.test(value)) {
        entityId = value;
        break;
      }
    }
    if (/SELECT version/i.test(text)) {
      const version = versions.get(entityId);
      return version == null ? { rows: [] } : { rows: [{ version }] };
    }
    return scopeExists ? { rows: [{ id: entityId || "row" }] } : { rows: [] };
  };

  const writeChain = (kind: "update" | "delete") => ({
    where: (where: unknown) => {
      writes.push({ kind, where });
      return { returning: async () => [{ version: 1 }] };
    },
  });

  const tx = {
    execute,
    update: () => ({ set: () => writeChain("update") }),
    delete: () => writeChain("delete"),
  };
  const fake = {
    transaction: async (fn: (transaction: typeof tx) => Promise<unknown>) => fn(tx),
  };
  // The fake implements only the query-builder calls the executor makes.
  const database = fake as unknown as Database;
  return { database, writes };
}

const syncOps = [
  {
    opId: "sync-update",
    type: "update" as const,
    table: "line_items" as const,
    entityId: SYNC_LINE_1,
    baseVersion: 1,
    payload: { description: "changed" },
  },
  {
    opId: "sync-delete",
    type: "delete" as const,
    table: "line_items" as const,
    entityId: SYNC_LINE_2,
    baseVersion: 1,
    payload: {},
  },
];

describe("branch-scoped linked writes", () => {
  before(async () => {
    await app.ready();
  });

  after(async () => {
    await app.close();
    // The per-request session check reads memberships, which opens the pool.
    await closeDb();
  });

  test("cross-branch photo list and upload are blocked", async () => {
    mockCanAccessJob.mock.mockImplementation(async () => false);
    const listCalls = mockListJobPhotos.mock.calls.length;
    const saveCalls = mockSavePhoto.mock.calls.length;

    const list = await app.inject({
      method: "GET",
      url: `/api/photos/job/${JOB}`,
      headers: session(),
    });
    assert.equal(list.statusCode, 403);
    assert.equal(mockListJobPhotos.mock.calls.length, listCalls);

    const boundary = "----BranchScopeBoundary";
    const upload = await app.inject({
      method: "POST",
      url: `/api/photos/upload/${JOB}`,
      headers: {
        ...session(),
        "content-type": `multipart/form-data; boundary=${boundary}`,
      },
      body: multipartBody(boundary),
    });
    assert.equal(upload.statusCode, 403);
    assert.equal(mockSavePhoto.mock.calls.length, saveCalls);

    const args = lastAccessArguments();
    assert.equal(args?.[1], JOB);
    assert.equal((args?.[4] as { branchId?: string } | undefined)?.branchId, BRANCH);
  });

  test("cross-branch photo file access is blocked", async () => {
    mockCanAccessJob.mock.mockImplementation(async () => false);
    mockGetPhotoFile.mock.mockImplementation(async () => ({ record: photoRecord, buffer: Buffer.from("photo-bytes") }));

    const res = await app.inject({
      method: "GET",
      url: `/api/photos/${PHOTO}/file`,
      headers: session(),
    });
    assert.equal(res.statusCode, 404);
    assert.equal(res.body.includes("photo-bytes"), false);

    const args = lastAccessArguments();
    assert.equal(args?.[1], JOB);
    assert.equal((args?.[4] as { branchId?: string } | undefined)?.branchId, BRANCH);
  });

  test("cross-branch price-book purchase is blocked", async () => {
    mockCanAccessJob.mock.mockImplementation(async () => false);

    const res = await app.inject({
      method: "POST",
      url: `/api/price-book/jobs/${JOB}/purchases`,
      headers: session(),
      payload: { lines: [{ name: "part", amountCents: 1200 }] },
    });
    assert.equal(res.statusCode, 403);

    const args = lastAccessArguments();
    assert.equal(args?.[1], JOB);
    assert.equal((args?.[4] as { branchId?: string } | undefined)?.branchId, BRANCH);
  });

  test("cross-branch repair outcome is blocked", async () => {
    mockCanAccessJob.mock.mockImplementation(async () => false);

    const res = await app.inject({
      method: "POST",
      url: "/api/repair-brain/outcomes",
      headers: session(),
      payload: {
        jobId: JOB,
        equipmentId: EQUIPMENT,
        outcome: "successful",
      },
    });
    assert.equal(res.statusCode, 403);

    const args = lastAccessArguments();
    assert.equal(args?.[1], JOB);
    assert.equal((args?.[4] as { branchId?: string } | undefined)?.branchId, BRANCH);
  });

  test("cross-branch activity creation is blocked", async () => {
    mockCanAccessJob.mock.mockImplementation(async () => false);
    const emitCalls = mockSafeEmitActivity.mock.calls.length;

    const res = await app.inject({
      method: "POST",
      url: "/api/activities",
      headers: session(),
      payload: { jobId: JOB, kind: "note.added", summary: "cross-branch note" },
    });
    assert.equal(res.statusCode, 403);
    assert.equal(mockSafeEmitActivity.mock.calls.length, emitCalls);

    const args = lastAccessArguments();
    assert.equal(args?.[1], JOB);
    assert.equal((args?.[4] as { branchId?: string } | undefined)?.branchId, BRANCH);
  });

  test("org-level activity without a jobId is still allowed", async () => {
    mockCanAccessJob.mock.mockImplementation(async () => false);
    const accessCalls = mockCanAccessJob.mock.calls.length;
    const emitCalls = mockSafeEmitActivity.mock.calls.length;

    const res = await app.inject({
      method: "POST",
      url: "/api/activities",
      headers: session(),
      payload: { customerId: CUSTOMER, kind: "note.added", summary: "org note" },
    });
    assert.equal(res.statusCode, 201);
    assert.equal(mockCanAccessJob.mock.calls.length, accessCalls);
    assert.equal(mockSafeEmitActivity.mock.calls.length, emitCalls + 1);
  });

  test("sync update and delete carry the branch predicate in final SQL", async () => {
    const { database, writes } = buildSyncDb(true);
    const results = await applyOps(database, SYNC_ORG, syncOps, {
      role: "owner",
      userId: USER,
      branchId: BRANCH,
    });

    assert.deepEqual(
      results.map((result) => result.ok),
      [true, true],
    );
    assert.equal(writes.length, 2);
    for (const write of writes) {
      const text = sqlText(write.where);
      assert.match(text, /EXISTS/i);
      assert.match(text, /jobs/i);
      assert.ok(text.includes(BRANCH), text);
    }
  });

  test("sync cross-branch update and delete are blocked", async () => {
    const { database, writes } = buildSyncDb(false);
    const results = await applyOps(database, SYNC_ORG, syncOps, {
      role: "owner",
      userId: USER,
      branchId: BRANCH,
    });

    assert.ok(results.every((result) => result.ok === false));
    assert.match(results[0]?.error?.message ?? "", /branch/i);
    assert.equal(writes.length, 0);
  });
});
