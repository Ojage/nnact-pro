import assert from "node:assert/strict";
import { createHash } from "node:crypto";
import { readFileSync } from "node:fs";
import test from "node:test";
import { OPERATION_STATES } from "../src/operations.ts";

test("the operations contract sources match their versioned digests", () => {
  // The contract spans the logic file and its types file; both are pinned.
  const manifest = JSON.parse(
    readFileSync(new URL("../operations-contract.v1.json", import.meta.url), "utf8"),
  );

  assert.equal(manifest.contractVersion, "v1");
  assert.deepEqual(
    manifest.sources.map((s) => s.path),
    ["packages/shared/src/operations.ts", "packages/shared/src/operations.types.ts"],
  );
  for (const { path, sha256 } of manifest.sources) {
    const source = readFileSync(new URL(`../../../${path}`, import.meta.url));
    assert.equal(createHash("sha256").update(source).digest("hex"), sha256, `${path} changed without a contract digest update`);
  }
});

test("the operations contract exposes only canonical lifecycle states", () => {
  assert.deepEqual(OPERATION_STATES, [
    "queued",
    "preflight",
    "maintenance",
    "capturing",
    "encrypting",
    "verifying",
    "replicating",
    "validating",
    "committing",
    "rolling_back",
    "succeeded",
    "failed",
  ]);
});
