/**
 * Customer sign-in, the self-service portal and owner-issued portal links.
 *
 * This file is the module's public API: other modules import from here,
 * never from its internal folders. Its HTTP routes live in routes.ts.
 */

// Public API used by other modules.
export { hashPortalToken } from "./domain/portal-links.js";
