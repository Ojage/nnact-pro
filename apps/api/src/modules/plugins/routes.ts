import type { FastifyInstance } from "fastify";
import { pluginRoutes } from "./adapters/http/plugins.js";
import { pluginApiRoutes } from "./adapters/http/plugin-api.js";

/** Registers the plugins module's HTTP routes. Mounted by modules/index.ts. */
export async function pluginsModule(app: FastifyInstance) {
  await app.register(pluginRoutes, { prefix: "/plugins" });
  await app.register(pluginApiRoutes, { prefix: "/plugin" });
}
