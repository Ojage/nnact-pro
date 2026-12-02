import type { FastifyInstance } from "fastify";
import { smsAdminRoutes } from "./adapters/http/sms-settings.js";
import { messageRoutes } from "./adapters/http/messages.js";
import { notificationRoutes, pushTokenRoutes } from "./adapters/http/notifications.js";

/** Registers the communications module's HTTP routes. Mounted by modules/index.ts. */
export async function communicationsModule(app: FastifyInstance) {
  await app.register(smsAdminRoutes);
  await app.register(messageRoutes);
  await app.register(notificationRoutes, { prefix: "/notifications" });
  await app.register(pushTokenRoutes, { prefix: "/push-tokens" });
}
