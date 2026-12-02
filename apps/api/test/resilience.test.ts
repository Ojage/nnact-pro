import assert from "node:assert/strict";
import test from "node:test";
import Fastify from "fastify";
import { registerResilienceHooks } from "../src/platform/http/resilience.js";

async function minimalApp() {
  const app = Fastify({ logger: false });
  registerResilienceHooks(app);
  return app;
}

test("unknown routes return a standard error envelope with a request id", async () => {
  const app = await minimalApp();
  const response = await app.inject({ method: "GET", url: "/missing" });
  const body = response.json() as Record<string, unknown>;

  assert.equal(response.statusCode, 404);
  assert.equal(typeof body.error, "string");
  assert.equal(body.code, "NOT_FOUND");
  assert.equal(body.retryable, false);
  assert.equal(typeof body.requestId, "string");
  assert.equal(response.headers["x-request-id"], body.requestId);
  await app.close();
});

test("request ids are generated and caller-supplied ids are echoed", async () => {
  const app = await minimalApp();
  app.get("/ping", async () => ({ ok: true }));

  const generated = await app.inject({ method: "GET", url: "/ping" });
  assert.match(String(generated.headers["x-request-id"]), /^[0-9a-f-]{36}$/);

  const supplied = await app.inject({
    method: "GET",
    url: "/ping",
    headers: { "x-request-id": "client-request-42" },
  });
  assert.equal(supplied.headers["x-request-id"], "client-request-42");
  await app.close();
});

test("idempotency keys replay an identical 2xx JSON body", async () => {
  const app = await minimalApp();
  let calls = 0;
  app.post("/idem", async () => ({ ok: true, calls: ++calls }));

  const first = await app.inject({
    method: "POST",
    url: "/idem",
    headers: { "idempotency-key": "create-1", "content-type": "application/json" },
    payload: {},
  });
  const replay = await app.inject({
    method: "POST",
    url: "/idem",
    headers: { "Idempotency-Key": "create-1", "content-type": "application/json" },
    payload: {},
  });

  assert.equal(first.statusCode, 200);
  assert.equal(replay.statusCode, 200);
  assert.deepEqual(replay.json(), first.json());
  assert.equal(first.headers["idempotent-replay"], undefined);
  assert.equal(replay.headers["idempotent-replay"], "true");
  assert.equal(calls, 1);
  await app.close();
});

test("non-2xx responses are not cached", async () => {
  const app = await minimalApp();
  let calls = 0;
  app.post("/flaky", async (_request, reply) => {
    calls += 1;
    return reply.code(400).send({ error: `attempt-${calls}` });
  });

  const first = await app.inject({
    method: "POST",
    url: "/flaky",
    headers: { "idempotency-key": "failure-1" },
    payload: {},
  });
  const second = await app.inject({
    method: "POST",
    url: "/flaky",
    headers: { "idempotency-key": "failure-1" },
    payload: {},
  });

  assert.equal(first.statusCode, 400);
  assert.equal(second.statusCode, 400);
  assert.notEqual(first.json(), second.json());
  assert.equal(second.headers["idempotent-replay"], undefined);
  assert.equal(calls, 2);
  await app.close();
});

test("malformed JSON returns a friendly 400 with no stack trace", async () => {
  const app = await minimalApp();
  app.post("/json", async () => ({ ok: true }));

  const response = await app.inject({
    method: "POST",
    url: "/json",
    headers: { "content-type": "application/json" },
    payload: "{not json",
  });
  const body = response.json() as Record<string, unknown>;

  assert.equal(response.statusCode, 400);
  assert.match(String(body.error), /not valid JSON/i);
  assert.equal(body.code, "BAD_REQUEST");
  assert.equal("stack" in body, false);
  assert.equal(JSON.stringify(body).includes("at File"), false);
  await app.close();
});
