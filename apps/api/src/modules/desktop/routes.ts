import type { FastifyInstance } from "fastify";
import { desktopRoutes } from "./adapters/http/desktop.js";

/** Registers the desktop module's HTTP routes. Mounted by modules/index.ts. */
export async function desktopModule(app: FastifyInstance) {
  await app.register(desktopRoutes, { prefix: "/desktop" });
}
