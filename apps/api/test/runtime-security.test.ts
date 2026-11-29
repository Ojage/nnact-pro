import assert from "node:assert/strict";
import test from "node:test";
import {
  publicRegistrationEnabled,
  resolveCorsOrigin,
  resolveJwtSecret,
  resolvePublicWebUrl,
} from "../src/platform/config/runtime-security.js";

test("production rejects missing, default, and short JWT secrets", () => {
  for (const value of [undefined, "change-me-in-production", "too-short"]) {
    assert.throws(
      () => resolveJwtSecret({ NODE_ENV: "production", JWT_SECRET: value } as NodeJS.ProcessEnv),
      /JWT_SECRET/,
    );
  }
});

test("production accepts a sufficiently long unique JWT secret", () => {
  const secret = "r7o4Brz97ezjVdPkbAeLPr9VK2Xp9MHWdQ7cR8AL";
  assert.equal(resolveJwtSecret({ NODE_ENV: "production", JWT_SECRET: secret } as NodeJS.ProcessEnv), secret);
});

test("development uses a development-only fallback", () => {
  assert.match(resolveJwtSecret({ NODE_ENV: "development" } as NodeJS.ProcessEnv), /development-only/);
});

test("production requires explicit HTTPS CORS origins", () => {
  assert.throws(() => resolveCorsOrigin({ NODE_ENV: "production" } as NodeJS.ProcessEnv), /CORS_ORIGIN/);
  assert.throws(
    () => resolveCorsOrigin({ NODE_ENV: "production", CORS_ORIGIN: "*" } as NodeJS.ProcessEnv),
    /wildcard/,
  );
  assert.throws(
    () => resolveCorsOrigin({ NODE_ENV: "production", CORS_ORIGIN: "http://example.com" } as NodeJS.ProcessEnv),
    /HTTPS/,
  );
  assert.deepEqual(
    resolveCorsOrigin({
      NODE_ENV: "production",
      CORS_ORIGIN: "https://app.nnactpro.example,https://admin.nnactpro.example",
    } as NodeJS.ProcessEnv),
    ["https://app.nnactpro.example", "https://admin.nnactpro.example"],
  );
});

test("payment redirects require an exact HTTPS web origin in production", () => {
  assert.throws(() => resolvePublicWebUrl({ NODE_ENV: "production" } as NodeJS.ProcessEnv), /PUBLIC_WEB_URL/);
  assert.throws(
    () => resolvePublicWebUrl({ NODE_ENV: "production", PUBLIC_WEB_URL: "http://nnactpro.example" } as NodeJS.ProcessEnv),
    /HTTPS/,
  );
  assert.throws(
    () => resolvePublicWebUrl({ NODE_ENV: "production", PUBLIC_WEB_URL: "https://nnactpro.example/path" } as NodeJS.ProcessEnv),
    /without a path/,
  );
  assert.equal(
    resolvePublicWebUrl({ NODE_ENV: "production", PUBLIC_WEB_URL: "https://nnactpro.example/" } as NodeJS.ProcessEnv),
    "https://nnactpro.example",
  );
});

test("public organization registration is disabled by default in production", () => {
  assert.equal(publicRegistrationEnabled({ NODE_ENV: "production" } as NodeJS.ProcessEnv), false);
  assert.equal(
    publicRegistrationEnabled({ NODE_ENV: "production", NNPALLOW_PUBLIC_REGISTRATION: "true" } as NodeJS.ProcessEnv),
    true,
  );
  assert.equal(publicRegistrationEnabled({ NODE_ENV: "development" } as NodeJS.ProcessEnv), true);
  assert.equal(
    publicRegistrationEnabled({ NODE_ENV: "development", NNPALLOW_PUBLIC_REGISTRATION: "false" } as NodeJS.ProcessEnv),
    false,
  );
});
