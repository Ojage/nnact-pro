#!/usr/bin/env node
/**
 * Moves source files and rewrites every relative import that points at them.
 *
 *   node scripts/arch/move-files.mjs <map.json> [--write]
 *
 * The map is `{ "<old path>": "<new path>" }`, both relative to the repo root.
 * A new path may contain `@auto/`, which becomes `domain/` when the file has no
 * database, framework, SDK or Node I/O imports, and `application/` otherwise.
 *
 * Shims (files whose only statements are `export * from "x"` or `import "x"`)
 * under any scanned root are removed, and their importers are pointed at the
 * real file. Without `--write` the tool prints the plan and changes nothing.
 *
 * WHY: moving a file by hand breaks every relative import to it, and editors
 * miss string paths such as `mock.module("../src/x.js")` in tests. Resolving
 * each specifier to a real file and recomputing it from the importer's new
 * location keeps the move purely structural.
 */
import { execFileSync } from "node:child_process";
import { existsSync, readFileSync, writeFileSync, readdirSync, statSync, mkdirSync, renameSync, rmSync } from "node:fs";
import { dirname, join, relative, resolve, sep } from "node:path";

const ROOT = resolve(dirname(new URL(import.meta.url).pathname), "../..");
const SCAN_ROOTS = ["apps/api/src", "apps/api/test", "apps/api/scripts", "apps/agents/src", "apps/agents/test", "apps/worker/src", "apps/worker/test"];
const SOURCE_EXT = /\.(ts|tsx|mts|mjs|js)$/;
// A quoted relative specifier ending in a script extension: imports, exports,
// dynamic imports and test module mocks all use this form in this codebase.
const SPECIFIER = /(["'])(\.{1,2}\/[^"'\n]+?\.(?:js|ts|mjs|mts))\1/g;
const IMPURE_IMPORT = /from\s+["'](?:@nnact\/db|drizzle-orm[^"']*|fastify[^"']*|@fastify\/[^"']+|node:(?:fs|child_process|net|http|https)[^"']*|postgres|puppeteer|stripe|nodemailer|firebase-admin|openai|@anthropic-ai\/[^"']+|ioredis)["']/;

const toPosix = (p) => p.split(sep).join("/");
const [, , mapFile, flag] = process.argv;
if (!mapFile) {
  console.error("usage: move-files.mjs <map.json> [--write]");
  process.exit(2);
}
const write = flag === "--write";

function walk(dir, out = []) {
  if (!existsSync(dir)) return out;
  for (const name of readdirSync(dir)) {
    if (name === "node_modules" || name === "dist") continue;
    const full = join(dir, name);
    if (statSync(full).isDirectory()) walk(full, out);
    else if (SOURCE_EXT.test(name)) out.push(full);
  }
  return out;
}

/** Resolves a relative specifier to an existing source file, or null. */
function resolveSpecifier(fromFile, spec) {
  const base = resolve(dirname(fromFile), spec);
  const candidates = [base, base.replace(/\.js$/, ".ts"), base.replace(/\.js$/, ".tsx"), base.replace(/\.mjs$/, ".mts")];
  return candidates.find((c) => existsSync(c) && statSync(c).isFile()) ?? null;
}

/** A one-line redirect left behind by an earlier move; never an index.ts barrel. */
function isShim(file) {
  if (/(^|\/)index\.[cm]?[jt]s$/.test(toPosix(file))) return false;
  const statements = readFileSync(file, "utf8")
    .split("\n")
    .map((l) => l.trim())
    .filter((l) => l && !l.startsWith("//"));
  return statements.length === 1 && statements.every((l) => /^(export \* from|import) ["'][^"']+["'];?$/.test(l));
}

const files = SCAN_ROOTS.flatMap((r) => walk(join(ROOT, r)));
const map = JSON.parse(readFileSync(resolve(mapFile), "utf8"));

// Final location of every moved file (absolute paths).
const moved = new Map();
for (const [from, to] of Object.entries(map)) {
  const abs = join(ROOT, from);
  if (!existsSync(abs)) throw new Error(`map source does not exist: ${from}`);
  let target = to;
  if (target.includes("@auto/")) {
    const pure = !IMPURE_IMPORT.test(readFileSync(abs, "utf8"));
    target = target.replace("@auto/", pure ? "domain/" : "application/");
  }
  if (existsSync(join(ROOT, target)) && !map[target]) throw new Error(`target already exists: ${target}`);
  moved.set(abs, join(ROOT, target));
}
const targets = new Set(moved.values());
if (targets.size !== moved.size) throw new Error("two files map to the same target");

// Shims redirect to whatever they re-export.
const shims = new Map();
for (const file of files) {
  if (moved.has(file) || !isShim(file)) continue;
  const spec = [...readFileSync(file, "utf8").matchAll(SPECIFIER)][0]?.[2];
  const real = spec && resolveSpecifier(file, spec);
  if (real) shims.set(file, real);
}
const finalOf = (abs) => {
  let current = abs;
  for (let i = 0; i < 10 && shims.has(current); i++) current = shims.get(current);
  return moved.get(current) ?? current;
};

let rewrites = 0;
const outputs = new Map();
for (const file of files) {
  if (shims.has(file)) continue;
  const newFile = moved.get(file) ?? file;
  const text = readFileSync(file, "utf8");
  const next = text.replace(SPECIFIER, (whole, quote, spec) => {
    const real = resolveSpecifier(file, spec);
    if (!real) return whole;
    const target = finalOf(real);
    const ext = spec.match(/\.(js|ts|mjs|mts)$/)[0];
    let rel = toPosix(relative(dirname(newFile), target)).replace(/\.(ts|tsx|mts)$/, ext === ".ts" ? ".ts" : ext === ".mjs" ? ".mjs" : ".js");
    if (!rel.startsWith(".")) rel = `./${rel}`;
    if (rel === spec) return whole;
    rewrites++;
    return `${quote}${rel}${quote}`;
  });
  outputs.set(file, { newFile, text: next, changed: next !== text });
}

console.log(`files scanned: ${files.length}, moves: ${moved.size}, shims removed: ${shims.size}, specifiers rewritten: ${rewrites}`);
for (const [from, to] of moved) console.log(`  move ${toPosix(relative(ROOT, from))} -> ${toPosix(relative(ROOT, to))}`);
for (const shim of shims.keys()) console.log(`  drop ${toPosix(relative(ROOT, shim))}`);
if (!write) process.exit(0);

const git = (...args) => execFileSync("git", args, { cwd: ROOT, stdio: ["ignore", "pipe", "pipe"] });
const tracked = (abs) => {
  try {
    git("ls-files", "--error-unmatch", relative(ROOT, abs));
    return true;
  } catch {
    return false;
  }
};
for (const [from, to] of moved) {
  mkdirSync(dirname(to), { recursive: true });
  // Untracked files (new work not yet committed) move on disk; git sees them as new.
  if (tracked(from)) git("mv", relative(ROOT, from), relative(ROOT, to));
  else renameSync(from, to);
}
for (const shim of shims.keys()) {
  if (tracked(shim)) git("rm", "-q", "-f", relative(ROOT, shim));
  else rmSync(shim);
}
for (const { newFile, text, changed } of outputs.values()) if (changed) writeFileSync(newFile, text);
console.log("done");
