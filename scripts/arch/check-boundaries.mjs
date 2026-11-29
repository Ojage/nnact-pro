#!/usr/bin/env node
/**
 * Enforces the API's module boundaries (see docs/adr/0058-modular-monolith.md).
 *
 *   node scripts/arch/check-boundaries.mjs            # check against the baseline
 *   node scripts/arch/check-boundaries.mjs --update   # rewrite the baseline
 *
 * Rules, for files under apps/api/src:
 *   platform-imports-module    platform/ never imports modules/.
 *   cross-module-internal      a module imports another module only through
 *                              modules/<name>/index.ts.
 *   impure-domain              domain/ imports no database, framework, SDK or
 *                              Node I/O, and nothing from application/ or adapters/.
 *   application-imports-http   application/ never imports adapters/http/.
 *
 * WHY: the codebase predates these rules, so existing violations live in a
 * baseline. New violations fail CI, and a baseline entry that no longer occurs
 * also fails, so the baseline can only shrink.
 */
import { readFileSync, writeFileSync, readdirSync, statSync, existsSync } from "node:fs";
import { dirname, join, relative, resolve, sep } from "node:path";

const ROOT = resolve(dirname(new URL(import.meta.url).pathname), "../..");
const SRC = join(ROOT, "apps/api/src");
const BASELINE = join(ROOT, "scripts/arch/boundaries-baseline.json");
const SPECIFIER = /(?:from|import)\s*\(?\s*["'](\.{1,2}\/[^"']+)["']/g;
const BARE = /(?:from|import)\s*\(?\s*["']([^."'][^"']*)["']/g;
const IMPURE_PACKAGE = /^(?:@nnact\/db|drizzle-orm|fastify|@fastify\/|node:(?:fs|child_process|net|http|https)|postgres$|puppeteer|stripe|nodemailer|firebase-admin|openai|@anthropic-ai\/|ioredis)/;

const toPosix = (p) => p.split(sep).join("/");
const walk = (dir, out = []) => {
  for (const name of readdirSync(dir)) {
    const full = join(dir, name);
    if (statSync(full).isDirectory()) walk(full, out);
    else if (/\.ts$/.test(name)) out.push(full);
  }
  return out;
};
const resolveImport = (from, spec) => {
  const base = resolve(dirname(from), spec);
  return [base, base.replace(/\.js$/, ".ts"), join(base, "index.ts")].find((p) => existsSync(p) && statSync(p).isFile());
};
/** Splits a src-relative path into its area: platform, a module, or the root. */
const areaOf = (rel) => {
  const parts = rel.split("/");
  if (parts[0] === "modules" && parts.length > 2) return { kind: "module", name: parts[1], layer: parts[2], rest: parts.slice(2).join("/") };
  if (parts[0] === "platform") return { kind: "platform", name: parts[1] };
  return { kind: "root" };
};

const violations = new Set();
for (const file of walk(SRC)) {
  const rel = toPosix(relative(SRC, file));
  const from = areaOf(rel);
  const text = readFileSync(file, "utf8");
  for (const [, spec] of text.matchAll(SPECIFIER)) {
    const target = resolveImport(file, spec);
    if (!target || !target.startsWith(SRC)) continue;
    const to = areaOf(toPosix(relative(SRC, target)));
    const targetRel = toPosix(relative(SRC, target));
    if (from.kind === "platform" && to.kind === "module") violations.add(`platform-imports-module ${rel} -> ${targetRel}`);
    if (from.kind === "module" && to.kind === "module" && from.name !== to.name && to.rest !== "index.ts")
      violations.add(`cross-module-internal ${rel} -> ${targetRel}`);
    if (from.kind === "module" && from.layer === "domain" && to.kind === "module" && (to.layer === "application" || to.layer === "adapters"))
      violations.add(`impure-domain ${rel} -> ${targetRel}`);
    if (from.kind === "module" && from.layer === "application" && to.kind === "module" && to.rest.startsWith("adapters/http/"))
      violations.add(`application-imports-http ${rel} -> ${targetRel}`);
  }
  if (from.kind === "module" && from.layer === "domain") {
    for (const [, pkg] of text.matchAll(BARE)) {
      if (IMPURE_PACKAGE.test(pkg)) violations.add(`impure-domain ${rel} -> ${pkg}`);
    }
  }
}

const current = [...violations].sort();
if (process.argv.includes("--update")) {
  writeFileSync(BASELINE, `${JSON.stringify(current, null, 2)}\n`);
  console.log(`baseline written: ${current.length} existing violations`);
  process.exit(0);
}
const baseline = new Set(existsSync(BASELINE) ? JSON.parse(readFileSync(BASELINE, "utf8")) : []);
const added = current.filter((v) => !baseline.has(v));
const fixed = [...baseline].filter((v) => !violations.has(v));
for (const v of added) console.error(`NEW  ${v}`);
for (const v of fixed) console.error(`GONE ${v}  (remove it from the baseline: run with --update)`);
if (added.length || fixed.length) {
  console.error(`\nModule boundary check failed: ${added.length} new, ${fixed.length} fixed but still in the baseline.`);
  process.exit(1);
}
console.log(`Module boundaries OK (${current.length} known violations in the baseline).`);
