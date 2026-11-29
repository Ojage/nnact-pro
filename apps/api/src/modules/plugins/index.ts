/**
 * Installed plugins and the plugin API.
 *
 * This file is the module's public API: other modules import from here,
 * never from its internal folders. Its HTTP routes live in routes.ts.
 */

// Public API used by other modules.
export { safeEmitEvent } from "./application/bus.js";
