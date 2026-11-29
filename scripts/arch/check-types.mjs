#!/usr/bin/env node
/**
 * Enforces the project's typing rules on every tracked .ts and .tsx file.
 *
 *   no-any            The `any` type is not allowed anywhere, including tests.
 *                     Use `unknown` at boundaries and narrow it with a schema
 *                     or a type guard, or write the real type.
 *   types-in-logic    A file that contains runtime code declares no types or
 *                     interfaces. Declarations live in a sibling
 *                     `<name>.types.ts` file, which contains declarations,
 *                     imports and exports only. Exempt: tests, `.d.ts` files,
 *                     and module augmentation blocks (`declare module "x"`).
 *
 *   node scripts/arch/check-types.mjs [--rule=no-any]
 *
 * WHY: one mechanical rule set keeps types honest and easy to find across
 * seven apps and five packages. The checker uses the TypeScript parser, so
 * comments and strings that mention these words never trigger it.
 */
import { createRequire } from "node:module";
import { execFileSync } from "node:child_process";
import { readFileSync } from "node:fs";
import { dirname, resolve } from "node:path";

const ROOT = resolve(dirname(new URL(import.meta.url).pathname), "../..");
const ts = createRequire(resolve(ROOT, "apps/api/package.json"))("typescript");
const only = process.argv.find((a) => a.startsWith("--rule="))?.slice("--rule=".length);
const enabled = (rule) => !only || only === rule;

const files = execFileSync("git", ["ls-files", "--cached", "--others", "--exclude-standard", "*.ts", "*.tsx"], { cwd: ROOT, encoding: "utf8" })
  .split("\n")
  .filter((f) => f && !f.endsWith(".d.ts") && !f.includes("node_modules/"));

const isTest = (f) => /(^|\/)(test|tests|e2e|__tests__)\//.test(f) || /\.(test|spec)\.tsx?$/.test(f);
const isTypeDeclaration = (n) => ts.isTypeAliasDeclaration(n) || ts.isInterfaceDeclaration(n);
const insideModuleDeclaration = (node) => {
  for (let p = node.parent; p; p = p.parent) if (ts.isModuleDeclaration(p)) return true;
  return false;
};
/** Statements a types file may contain: declarations, imports, exports, augmentation. */
const isTypeLevelStatement = (s) =>
  isTypeDeclaration(s) ||
  ts.isImportDeclaration(s) ||
  ts.isExportDeclaration(s) ||
  ts.isModuleDeclaration(s) ||
  ts.isEmptyStatement(s);

const problems = [];
for (const rel of files) {
  const text = readFileSync(resolve(ROOT, rel), "utf8");
  const sf = ts.createSourceFile(rel, text, ts.ScriptTarget.Latest, true, rel.endsWith(".tsx") ? ts.ScriptKind.TSX : ts.ScriptKind.TS);
  const at = (node) => `${rel}:${sf.getLineAndCharacterOfPosition(node.getStart(sf)).line + 1}`;
  const checkLogic = enabled("types-in-logic") && !isTest(rel) && sf.statements.some((s) => !isTypeLevelStatement(s));
  const visit = (node) => {
    if (enabled("no-any") && node.kind === ts.SyntaxKind.AnyKeyword) {
      problems.push(`no-any          ${at(node)}  ${node.parent.getText(sf).split("\n")[0].slice(0, 90)}`);
    }
    if (checkLogic && isTypeDeclaration(node) && !insideModuleDeclaration(node)) {
      problems.push(`types-in-logic  ${at(node)}  ${node.name.text} (move it to ${rel.replace(/\.tsx?$/, ".types.ts")})`);
    }
    ts.forEachChild(node, visit);
  };
  visit(sf);
}

if (problems.length) {
  for (const p of problems) console.error(p);
  console.error(`\nType policy check failed: ${problems.length} problem(s). See scripts/arch/check-types.mjs for the rules.`);
  process.exit(1);
}
console.log(`Type policy OK (${files.length} files${only ? `, rule ${only}` : ""}).`);
