#!/usr/bin/env node
/**
 * Renders the sign-up illustration SVGs to WebP at twice their drawn size.
 *
 *   python3 scripts/brand/signup-art/build_svgs.py
 *   node scripts/brand/signup-art/render.mjs
 *
 * Chromium (from the web app's Playwright install) rasterizes each SVG at
 * 2x, then Pillow encodes a high-quality WebP into apps/web/public/brand/signup/.
 */
import { createRequire } from "node:module";
import { execFileSync } from "node:child_process";
import { readFileSync, mkdirSync, mkdtempSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import { dirname, join, resolve } from "node:path";

const HERE = dirname(new URL(import.meta.url).pathname);
const ROOT = resolve(HERE, "../../..");
const OUT = join(ROOT, "apps/web/public/brand/signup");
const { chromium } = createRequire(join(ROOT, "apps/web/package.json"))("@playwright/test");

mkdirSync(OUT, { recursive: true });
const work = mkdtempSync(join(tmpdir(), "signup-art-"));
const browser = await chromium.launch();
const page = await browser.newPage({ viewport: { width: 820, height: 1025 }, deviceScaleFactor: 2 });
for (const scene of ["account", "company", "branch", "review", "done"]) {
  const svg = readFileSync(join(HERE, `${scene}.svg`), "utf8");
  await page.setContent(`<!doctype html><html><body style="margin:0">${svg}</body></html>`);
  const png = join(work, `${scene}.png`);
  await page.locator("svg").screenshot({ path: png });
  execFileSync("python3", [
    "-c",
    "import sys; from PIL import Image; Image.open(sys.argv[1]).convert('RGB').save(sys.argv[2], 'WEBP', quality=92, method=6)",
    png,
    join(OUT, `signup-${scene}.webp`),
  ]);
  console.log(`rendered signup-${scene}.webp`);
}
await browser.close();
rmSync(work, { recursive: true, force: true });
