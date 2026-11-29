import type { FastifyInstance } from "fastify";
import { quoteReviewRoutes, priceBookRoutes } from "./adapters/http/price-book.js";
import { catalogRoutes } from "./adapters/http/catalog.js";

/** Registers the price-book module's HTTP routes. Mounted by modules/index.ts. */
export async function priceBookModule(app: FastifyInstance) {
  await app.register(quoteReviewRoutes);
  await app.register(priceBookRoutes, { prefix: "/price-book" });
  await app.register(catalogRoutes, { prefix: "/catalog" });
}
