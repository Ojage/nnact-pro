/**
 * Durable PDF documents for estimates and invoices.
 *
 * This file is the module's public API: other modules import from here,
 * never from its internal folders. Its HTTP routes live in routes.ts.
 */

// Public API used by other modules.
export { ensureEstimateDocument, ensureInvoiceDocument } from "./application/documents.js";
