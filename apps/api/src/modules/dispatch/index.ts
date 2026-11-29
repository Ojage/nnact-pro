/**
 * Technician ranking for dispatch suggestions: pure, deterministic rules.
 *
 * This file is the module's public surface: other modules import from here,
 * never from its internal folders.
 */

// Public API used by other modules.
export { buildRankingInput, dispatchAgentEnabled, dispatchShadowMode, loadEligibleJob } from "./application/input.js";
export { rankDispatchTechnicians } from "./domain/ranking.js";
