import type { FastifyInstance } from "fastify";
import { aiRoutes } from "./adapters/http/ai-settings.js";

/** Registers the ai module's HTTP routes. Mounted by modules/index.ts. */
export async function aiModule(app: FastifyInstance) {
  await app.register(aiRoutes, { prefix: "/ai" });
}
