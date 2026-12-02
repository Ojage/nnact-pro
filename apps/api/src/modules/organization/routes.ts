import type { FastifyInstance } from "fastify";
import { branchRoutes } from "./adapters/http/branches.js";
import { userRoutes } from "./adapters/http/users.js";
import { walkthroughRoutes } from "./adapters/http/walkthroughs.js";
import { orgSettingsRoutes } from "./adapters/http/org-settings.js";
import { authRoutes } from "./adapters/http/sign-in.js";

/** Registers the organization module's HTTP routes. Mounted by modules/index.ts. */
export async function organizationModule(app: FastifyInstance) {
  await app.register(authRoutes, { prefix: "/auth" });
  await app.register(branchRoutes);
  await app.register(userRoutes, { prefix: "/users" });
  await app.register(walkthroughRoutes, { prefix: "/me" });
  await app.register(orgSettingsRoutes, { prefix: "/org" });
}
