import assert from "node:assert/strict";
import { registerHooks } from "node:module";
import test from "node:test";

const sharedResilience = new URL("../../../../packages/shared/src/resilience.ts", import.meta.url).href;
const sharedApiError = new URL("../../../../packages/shared/src/api-error.ts", import.meta.url).href;
const sharedStub = `data:text/javascript,export * from "${sharedResilience}";export * from "${sharedApiError}";`;

registerHooks({
  resolve(specifier, context, nextResolve) {
    if (specifier === "@nnact/shared") {
      return { url: sharedStub, shortCircuit: true };
    }
    return nextResolve(specifier, context);
  },
});

const {
  ApiError,
  apiErrorFromResponse,
  circuitFor,
  getConnectionSnapshot,
  inferConnectivity,
  parseApiError,
  resetResilienceState,
  resilientFetch,
  retryWithBackoff,
} = await import("./resilience.ts");

test("ApiError parses the standard envelope", () => {
  const error = parseApiError(429, JSON.stringify({
    error: "Too many requests. Wait a moment and try again.",
    code: "RATE_LIMITED",
    retryable: true,
    retryAfterSeconds: 7,
    requestId: "req_123",
    fieldErrors: { email: ["Enter a valid email."] },
  }));

  assert.equal(error.status, 429);
  assert.equal(error.code, "RATE_LIMITED");
  assert.equal(error.retryable, true);
  assert.equal(error.retryAfterSeconds, 7);
  assert.equal(error.requestId, "req_123");
  assert.deepEqual(error.fieldErrors, { email: ["Enter a valid email."] });
});

test("retryWithBackoff retries transient failures and returns the result", async () => {
  let attempts = 0;
  const result = await retryWithBackoff(async () => {
    attempts += 1;
    if (attempts < 3) throw new ApiError({ status: 503, retryable: true });
    return "ok";
  }, { baseDelayMs: 1, maxDelayMs: 1, sleep: async () => {} });

  assert.equal(result, "ok");
  assert.equal(attempts, 3);
});

test("retryWithBackoff respects Retry-After over jitter", async () => {
  const delays: number[] = [];
  await assert.rejects(
    retryWithBackoff(async () => {
      throw new ApiError({ status: 429, retryable: true, retryAfterSeconds: 2 });
    }, {
      maxAttempts: 2,
      maxRetryAfterMs: 5_000,
      baseDelayMs: 1,
      maxDelayMs: 1,
      sleep: async (ms: number) => { delays.push(ms); },
    }),
  );

  assert.equal(delays.length, 1);
  assert.equal(delays[0], 2_000);
});

test("circuit breakers are isolated per origin", () => {
  resetResilienceState();
  const breaker = circuitFor("https://api.example/api/jobs");
  for (let index = 0; index < 5; index += 1) breaker.recordFailure();

  assert.equal(breaker.state, "open");
  assert.equal(circuitFor("https://second.example/api/jobs").state, "closed");
  assert.equal(getConnectionSnapshot().circuits.length, 2);
  resetResilienceState();
});

test("connectivity is inferred from failed requests", () => {
  assert.equal(inferConnectivity(new TypeError("Failed to fetch")), "offline");
  assert.equal(inferConnectivity(new ApiError({ status: 503 })), "degraded");
  assert.equal(inferConnectivity(new ApiError({ status: 400 })), "online");
});

test("resilientFetch reuses the Idempotency-Key across retries and reads Retry-After", async () => {
  resetResilienceState();
  const originalFetch = globalThis.fetch;
  const keys: Array<string | null> = [];
  let calls = 0;
  globalThis.fetch = async (_input, init) => {
    calls += 1;
    const headers = new Headers(init?.headers);
    keys.push(headers.get("idempotency-key"));
    if (calls === 1) {
      return new Response("busy", { status: 503, headers: { "retry-after": "0" } });
    }
    return new Response(JSON.stringify({ ok: true }), { status: 200 });
  };

  try {
    const response = await resilientFetch(
      "https://api.example/api/diagnostics/offline-batch",
      { method: "POST", body: JSON.stringify({ ops: [] }) },
      { baseDelayMs: 1, maxDelayMs: 1, sleep: async () => {} },
    );
    assert.equal(response.status, 200);
    assert.equal(calls, 2);
    assert.ok(keys[0]);
    assert.equal(keys[0], keys[1]);
  } finally {
    globalThis.fetch = originalFetch;
    resetResilienceState();
  }
});

test("apiErrorFromResponse reads the retry-after header", async () => {
  const response = new Response(JSON.stringify({ error: "Wait", code: "RATE_LIMITED" }), {
    status: 429,
    headers: { "retry-after": "3" },
  });
  const error = await apiErrorFromResponse(response);
  assert.equal(error.retryAfterSeconds, 3);
  assert.equal(error.message, "Wait");
});
