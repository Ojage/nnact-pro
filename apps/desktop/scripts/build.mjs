// Bundles the desktop app into dist/. Everything (the shared sync engine,
// electron-updater) is bundled, so the installer carries no node_modules.
import { copyFileSync, mkdirSync, rmSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";
import { build } from "esbuild";

const root = join(dirname(fileURLToPath(import.meta.url)), "..");
const out = join(root, "dist");
const production = process.env.NODE_ENV === "production";

rmSync(out, { recursive: true, force: true });

const shared = {
  bundle: true,
  sourcemap: production ? false : "inline",
  minify: production,
  legalComments: "none",
  logLevel: "warning",
  absWorkingDir: root,
};

await Promise.all([
  // Main process and preloads: Node/Electron, CommonJS (sandboxed preloads must be one file).
  build({
    ...shared,
    entryPoints: { "main/main": "src/main/main.ts", "preload/setup": "src/preload/setup.ts", "preload/console": "src/preload/console.ts" },
    outdir: out,
    platform: "node",
    target: "node22",
    format: "cjs",
    external: ["electron"],
  }),
  // Setup screen: a plain browser script, no Node.
  build({
    ...shared,
    entryPoints: { "setup/setup": "src/setup/setup.ts" },
    outdir: out,
    platform: "browser",
    target: "chrome130",
    format: "iife",
  }),
]);

mkdirSync(join(out, "setup"), { recursive: true });
copyFileSync(join(root, "src/setup/index.html"), join(out, "setup/index.html"));
copyFileSync(join(root, "src/setup/setup.css"), join(out, "setup/setup.css"));
// The same hills as the console's sign-in page.
copyFileSync(join(root, "../web/public/brand/signin/landscape.svg"), join(out, "setup/landscape.svg"));
copyFileSync(join(root, "../web/public/brand/nnact-pro-logo-128.webp"), join(out, "setup/logo.webp"));
console.log("desktop: built dist/");
