/**
 * Diagnostic workflows, offline packs, outputs and the Repair Brain knowledge base.
 *
 * This file is the module's public API: other modules import from here,
 * never from its internal folders. Its HTTP routes live in routes.ts.
 */

// Public API used by other modules.
export { searchRepairBrain } from "./application/repair-brain.js";
