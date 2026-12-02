/**
 * Estimates, their options and customer approval.
 *
 * This file is the module's public API: other modules import from here,
 * never from its internal folders. Its HTTP routes live in routes.ts.
 */

// Public API used by other modules.
export { createDepositInvoiceTx } from "./application/estimate-approval.js";
export { createEstimateInOrg } from "./application/estimate-creation.js";
export { assertEstimateApprovalAllowed, nextEstimateLifecycle } from "./domain/estimate-lifecycle.js";
