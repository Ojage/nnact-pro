import type { FastifyInstance } from "fastify";
import { documentRoutes } from "./adapters/http/documents.js";

/** Registers the documents module's HTTP routes. Mounted by modules/index.ts. */
export async function documentsModule(app: FastifyInstance) {
  await app.register(documentRoutes);
}
