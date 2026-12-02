/**
 * Expenses, bills, advances, petty cash, budgets, finance reports and receipts.
 *
 * This file is the module's public API: other modules import from here,
 * never from its internal folders. Its HTTP routes live in routes.ts.
 */

// Public API used by other modules.
export { getFinanceReceipt, receiptPublicUrl, saveFinanceReceipt } from "./adapters/storage/finance-files.js";
export { isOfficeRole } from "./application/finance-utils.js";
