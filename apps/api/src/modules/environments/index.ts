/**
 * Environments: production and the persistent sandbox, each person's
 * environment choice, sandbox reset and sample data
 * (docs/adr/0061-environments-as-linked-organizations.md).
 *
 * This file is the module's public API: other modules import from here,
 * never from its internal folders. Its HTTP routes live in routes.ts.
 */
export { sampleDataset } from "./domain/sample-data.js";
