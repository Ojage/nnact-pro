import { existsSync } from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";

const moduleDir = path.dirname(fileURLToPath(import.meta.url));
const candidates = [
  path.resolve(moduleDir, "../../../../../.env"),
  path.resolve(moduleDir, "../../../../.env"),
  path.resolve(moduleDir, "../../../.env"),
];

for (const candidate of candidates) {
  try {
    if (existsSync(candidate)) {
      process.loadEnvFile(candidate);
      break;
    }
  } catch {
    /* Best-effort: environments may supply their own variables. */
  }
}
