import assert from "node:assert/strict";
import test from "node:test";
import {
  CircuitBreaker,
  retryAfterMs,
  retryDelayMs,
  shouldRetryRequest,
} from "../src/resilience.ts";
import { apiErrorMessage, parseApiErrorBody } from "../src/api-error.ts";

test("parseApiErrorBody keeps the standard envelope fields", () => {
  const error = parseApiErrorBody(429, JSON.stringify({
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
  assert.equal(retryAfterMs(error), 7_000);
});

test("apiErrorMessage still handles legacy plain-text and object bodies", () => {
  assert.equal(apiErrorMessage(503, "upstream went away"), "upstream went away");
  assert.equal(apiErrorMessage(403, JSON.stringify({ error: "Forbidden" })), "Forbidden");
  assert.equal(apiErrorMessage(429, "{}"), "Too many requests. Please wait a moment and try again.");
});

test("retry policy only allows transient statuses and network failures", () => {
  assert.equal(shouldRetryRequest({ status: 503 }, 1), true);
  assert.equal(shouldRetryRequest({ status: 429 }, 1), true);
  assert.equal(shouldRetryRequest({ status: 400 }, 1), false);
  assert.equal(shouldRetryRequest({ status: 401 }, 1), false);
  assert.equal(shouldRetryRequest({ code: "CIRCUIT_OPEN" }, 1), false);
  assert.equal(shouldRetryRequest({}, 3), false);
  assert.equal(shouldRetryRequest({ status: 503 }, 1, 9_000), false);
});

test("retryDelayMs stays inside full-jitter bounds", () => {
  assert.equal(retryDelayMs(1, () => 0), 0);
  assert.equal(retryDelayMs(1, () => 1), 250);
  assert.equal(retryDelayMs(2, () => 1), 500);
  assert.equal(retryDelayMs(8, () => 1), 2_000);
});

test("circuit breaker opens, cools down, and closes after a probe succeeds", () => {
  let now = 1_000;
  const breaker = new CircuitBreaker({ failureThreshold: 2, cooldownMs: 1_000 }, () => now);

  assert.equal(breaker.canRequest(), true);
  breaker.recordFailure();
  breaker.recordFailure();
  assert.equal(breaker.state, "open");
  assert.equal(breaker.canRequest(), false);

  now += 1_001;
  assert.equal(breaker.state, "half-open");
  assert.equal(breaker.canRequest(), true);
  assert.equal(breaker.canRequest(), false);
  breaker.recordSuccess();
  assert.equal(breaker.state, "closed");
  assert.equal(breaker.canRequest(), true);
});
