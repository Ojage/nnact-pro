// A plugin's manifest — the `plugin.json` an author publishes (or authors in TS
// via `defineManifest`). The OFP server stores these as rows in the `plugins`
// table; the fields here are the author-controlled subset.

import type { PluginManifest } from "./manifest.types.js";
export type { PluginManifest } from "./manifest.types.js";

/** Identity helper that gives a `plugin.json`-in-TS full type-checking. */
export function defineManifest(manifest: PluginManifest): PluginManifest {
  return manifest;
}
