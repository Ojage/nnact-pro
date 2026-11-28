import assert from "node:assert/strict";
import test from "node:test";
import {
  createResilientFetch,
  formatResilientError,
  resilienceToastMessage,
} from "./resilience.js";

function jsonResponse(status: number, body: unknown = { ok: status < 400 }) {
  return new Response(JSON.stringify(body), {
    status,
    headers: { "content-type": "application/json" },
  });
}

async function withoutJitter<T>(run: () => Promise<T>): Promise<T> {
  const original = Math.random;
  Math.random = () => 0;
  try {
    return await run();
  } finally {
    Math.random = original;
  }
}

test("client errors are not retried", async () => {
  for (const status of [400, 401]) {
    let calls = 0;
    const fetchFn = createResilientFetch(async () => {
      calls += 1;
      return jsonResponse(status, { message: "nope" });
    });
    const response = await fetchFn("/api/jobs");
    assert.equal(response.status, status);
    assert.equal(calls, 1);
  }
});

test("429 and 503 responses are retried up to three attempts", async () => {
  for (const status of [429, 503]) {
    let calls = 0;
    const fetchFn = createResilientFetch(async () => {
      calls += 1;
      return jsonResponse(status, { message: "busy" });
    });
    await withoutJitter(async () => {
      const response = await fetchFn("/api/jobs");
      assert.equal(response.status, status);
    });
    assert.equal(calls, 3);
  }
});

test("idempotency keys are added only to safe POST requests", async () => {
  const seen: Array<{ url: string; key: string | null }> = [];
  const fetchFn = createResilientFetch(async (input, init) => {
    const headers = new Headers(init?.headers);
    seen.push({ url: String(input), key: headers.get("Idempotency-Key") });
    return jsonResponse(200);
  });

  await fetchFn("/api/jobs", { method: "POST", body: "{}" });
  await fetchFn("/api/auth/login", { method: "POST", body: "{}" });
  await fetchFn("/api/invoices/1/pay", { method: "POST", body: "{}" });
  await fetchFn("/api/ai/run", { method: "POST", body: "{}" });
  await fetchFn("/api/agent-office/runs/1/retry", { method: "POST", body: "{}" });

  assert.equal(seen.length, 5);
  assert.ok(seen[0].key);
  for (const entry of seen.slice(1)) assert.equal(entry.key, null);
});

test("the same idempotency key is reused across retries", async () => {
  const keys: string[] = [];
  const fetchFn = createResilientFetch(async (_input, init) => {
    keys.push(new Headers(init?.headers).get("Idempotency-Key") ?? "");
    return keys.length < 3 ? jsonResponse(503, { message: "busy" }) : jsonResponse(200);
  });
  await withoutJitter(async () => {
    const response = await fetchFn("/api/customers", { method: "POST", body: "{}" });
    assert.equal(response.status, 200);
  });
  assert.equal(keys.length, 3);
  assert.ok(keys[0]);
  assert.ok(keys.every((key) => key === keys[0]));
});

test("the circuit breaker opens after five failed origins requests", async () => {
  let calls = 0;
  const fetchFn = createResilientFetch(async () => {
    calls += 1;
    return jsonResponse(503, { message: "busy" });
  });

  await withoutJitter(async () => {
    for (let request = 0; request < 5; request += 1) {
      const response = await fetchFn("https://api.example.test/api/jobs");
      assert.equal(response.status, 503);
    }
    assert.equal(calls, 15);

    const response = await fetchFn("https://api.example.test/api/jobs");
    assert.equal(response.status, 503);
    assert.equal(calls, 15);
    const body = (await response.json()) as { code: string; message: string };
    assert.equal(body.code, "CIRCUIT_OPEN");
    assert.match(body.message, /temporarily unavailable/i);

    const otherOrigin = await fetchFn("https://other.example.test/api/jobs");
    assert.equal(otherOrigin.status, 503);
    assert.equal(calls, 18);
  });
});

test("formatting helpers translate failures into readable messages", () => {
  assert.equal(formatResilientError({ status: 429, data: { message: "slow down" } }).message, "slow down");
  assert.match(resilienceToastMessage({ status: 429 }), /too many requests/i);
  assert.match(resilienceToastMessage({ status: 503, code: "CIRCUIT_OPEN" }), /temporarily unavailable/i);
});
