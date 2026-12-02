import { randomUUID } from "node:crypto";
import { existsSync, mkdirSync, readFileSync, writeFileSync } from "node:fs";
import { dirname, join } from "node:path";
import type { DesktopConfig, ServerConfig } from "./config.types.js";

/**
 * NNACT's cloud by default. Self-hosted companies point the app at their own
 * server from the first setup screen; development uses NNACT_WEB_URL and
 * NNACT_API_URL.
 */
export const DEFAULT_SERVER: ServerConfig = {
  webUrl: process.env.NNACT_WEB_URL ?? "https://pro.nnact.com",
  apiUrl: process.env.NNACT_API_URL ?? "https://api.pro.nnact.com",
};

export function configPath(userData: string): string {
  return join(userData, "config.json");
}

export function loadConfig(userData: string): DesktopConfig {
  const file = configPath(userData);
  if (existsSync(file)) {
    try {
      const parsed = JSON.parse(readFileSync(file, "utf8")) as Partial<DesktopConfig>;
      if (parsed.deviceId && parsed.server?.webUrl && parsed.server.apiUrl) {
        return {
          server: parsed.server,
          deviceId: parsed.deviceId,
          branch: parsed.branch ?? null,
          setupCompletedAt: parsed.setupCompletedAt ?? null,
        };
      }
    } catch {
      // A damaged file starts setup again; nothing in it is secret or unsynced.
    }
  }
  return { server: DEFAULT_SERVER, deviceId: randomUUID(), branch: null, setupCompletedAt: null };
}

export function saveConfig(userData: string, config: DesktopConfig): void {
  const file = configPath(userData);
  mkdirSync(dirname(file), { recursive: true });
  writeFileSync(file, `${JSON.stringify(config, null, 2)}\n`, { mode: 0o600 });
}

/** Accepts an https URL, or http for this computer (development and on-site servers). */
export function normalizeServerUrl(input: string): string | null {
  try {
    const url = new URL(input.trim());
    const local = url.hostname === "localhost" || url.hostname === "127.0.0.1" || /^10\.|^192\.168\.|^172\.(1[6-9]|2\d|3[01])\./.test(url.hostname);
    if (url.protocol !== "https:" && !(url.protocol === "http:" && local)) return null;
    return url.origin;
  } catch {
    return null;
  }
}
