import type { FastifyInstance } from "fastify";
import { reviewRoutes } from "./adapters/http/reviews.js";
import { newsletterAdminRoutes } from "./adapters/http/newsletter.js";
import { contentRoutes } from "./adapters/http/content.js";
import { connectionRoutes } from "./adapters/http/connections.js";
import { publicContentRoutes, publicMediaRoute } from "./adapters/http/public-content.js";
import { publicRoutes } from "./adapters/http/public.js";

/** Registers the marketing module's HTTP routes. Mounted by modules/index.ts. */
export async function marketingModule(app: FastifyInstance) {
  await app.register(reviewRoutes, { prefix: "/reviews" });
  await app.register(newsletterAdminRoutes, { prefix: "/newsletter" });
  await app.register(contentRoutes, { prefix: "/content" });
  await app.register(connectionRoutes, { prefix: "/connections" });
  await app.register(publicContentRoutes, { prefix: "/public/content" });
  await app.register(publicMediaRoute, { prefix: "/public/media" });
  await app.register(publicRoutes, { prefix: "/public" });
}
