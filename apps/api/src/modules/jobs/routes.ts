import type { FastifyInstance } from "fastify";
import { jobRoutes } from "./adapters/http/jobs.js";
import { appointmentRoutes } from "./adapters/http/appointments.js";
import { lineItemRoutes } from "./adapters/http/line-items.js";
import { photoRoutes } from "./adapters/http/photos.js";
import { voiceNoteRoutes } from "./adapters/http/voice-notes.js";
import { recurringRoutes } from "./adapters/http/recurring.js";
import { comebackRoutes } from "./adapters/http/comebacks.js";

/** Registers the jobs module's HTTP routes. Mounted by modules/index.ts. */
export async function jobsModule(app: FastifyInstance) {
  await app.register(jobRoutes, { prefix: "/jobs" });
  await app.register(appointmentRoutes, { prefix: "/appointments" });
  await app.register(lineItemRoutes);
  await app.register(photoRoutes, { prefix: "/photos" });
  await app.register(voiceNoteRoutes);
  await app.register(recurringRoutes, { prefix: "/recurring" });
  await app.register(comebackRoutes, { prefix: "/comebacks" });
}
