import "./platform/config/env-bootstrap.js";
import { pathToFileURL } from "node:url";
import Fastify from "fastify";
import cors from "@fastify/cors";
import jwt from "@fastify/jwt";
import swagger from "@fastify/swagger";
import swaggerUi from "@fastify/swagger-ui";
import { healthRoutes } from "./platform/operations/http/health-routes.js";
import { activityRoutes } from "./platform/audit/http/activity-routes.js";
import { startGrowthScheduler } from "./modules/growth/application/scheduler.js";
import { operationRoutes } from "./platform/operations/http/operations-routes.js";
import { closeRedis } from "./modules/diagnostics/application/repair-brain-cache.js";
import { passwordChangeRequiredGuard } from "./platform/auth/password-change-guard.js";
import { diagnosticAuthoringGuard } from "./modules/diagnostics/application/diagnostic-authoring-guard.js";
import { repairBrainAuthorizationGuard } from "./modules/diagnostics/application/repair-brain-authorization.js";
import { operationalAuthorizationGuard } from "./platform/auth/authorization.js";
import { environmentSessionHook } from "./platform/environment/session-guard.js";
import { closeDocumentPdfBrowser } from "./modules/documents/adapters/pdf/render-document-pdf.js";
import { resolveCorsOrigin, resolveJwtSecret } from "./platform/config/runtime-security.js";
import { registerRequestIdHook, registerResilienceHooks } from "./platform/http/resilience.js";
import { applyApiSecurityHeaders, applyDocsSecurityHeaders } from "./platform/http/security-headers.js";
import { unifiedSessionCookieAuthenticationHook } from "./modules/customer-portal/adapters/http/customer-session-cookie.js";
import { registerModules } from "./modules/index.js";
import type { HealthProbes } from "./platform/operations/health.js";
import {
  createOperationsClient,
  type OperationsClient,
} from "./platform/operations/operations-client.js";
import {
  isMaintenanceExempt,
  isMutatingMethod,
  maintenanceReaderFromEnvironment,
  type MaintenanceReader,
  WorkerDrainTracker,
} from "./platform/operations/maintenance.js";

// API versioning constants
const API_VERSION = "v1";
const API_BASE = `/api/${API_VERSION}`;
const LEGACY_API_BASE = "/api";

function withVersion(path: string): string {
  return `${API_BASE}${path.startsWith("/") ? path : `/${path}`}`;
}

function withLegacy(path: string): string {
  return `${LEGACY_API_BASE}${path.startsWith("/") ? path : `/${path}`}`;
}

export function buildServer(
  options: {
    healthProbes?: HealthProbes;
    healthProbeTimeoutMs?: number;
    operationsClient?: OperationsClient;
    maintenanceReader?: MaintenanceReader;
  } = {},
) {
  // Scheduled outreach. Off unless GROWTH_SCHEDULER_ENABLED is explicitly set,
  // so a deploy cannot start sending on its own. The tick takes a Postgres
  // advisory lock, so running it on several replicas is safe.
  const growthScheduler =
    process.env.GROWTH_SCHEDULER_ENABLED === "true"
      ? startGrowthScheduler(Number(process.env.GROWTH_SCHEDULER_INTERVAL_MS ?? 60_000))
      : null;

  const app = Fastify({
    logger: true,
    bodyLimit: 1_048_576,
    trustProxy: process.env.TRUST_PROXY === "true",
  });
  registerRequestIdHook(app);
  app.addHook("onClose", async () => {
    growthScheduler?.stop();
    await closeRedis();
  });
  app.register(cors, {
    origin: resolveCorsOrigin(),
    credentials: true,
    exposedHeaders: ["Content-Disposition"],
  });
  app.register(jwt, {
    secret: resolveJwtSecret(),
    sign: { expiresIn: process.env.JWT_EXPIRES_IN ?? "12h" },
  });

  // Legacy path deprecation helper
  function addDeprecationHeader(routePrefix: string) {
    app.addHook("onRequest", async (request, reply) => {
      if (request.url.startsWith(routePrefix)) {
        reply.header("Deprecation", "true");
        reply.header("Link", `<${withVersion(request.url.replace(routePrefix, ""))}>; rel="successor-version"; title="Version ${API_VERSION}"`);
        reply.header("Sunset", "Sat, 01 Jan 2026 00:00:00 GMT");
      }
    });
  }
  app.register(swagger, {
    openapi: {
      info: {
        title: "NNACT Pro API",
        version: "0.1.0",
        description:
          "Field-service management API for NNACT Pro. Multi-tenant, role-based access. " +
          "All endpoints require organization context via JWT or API token.",
        contact: { name: "NNACT", url: "https://nnact.com" },
        license: { name: "Proprietary" },
      },
      servers: [
        { url: `/api/${API_VERSION}`, description: `Current stable version (${API_VERSION})` },
        { url: "/api", description: "Legacy (unversioned) — deprecated, will be removed in v2" },
      ],
      components: {
        securitySchemes: {
          bearerAuth: {
            type: "http",
            scheme: "bearer",
            bearerFormat: "JWT",
            description: "JWT access token from `/api/auth/login` or `/api/customer-auth/login`",
          },
          apiToken: {
            type: "apiKey",
            in: "header",
            name: "X-API-Token",
            description: "Plugin API token (org-scoped, HMAC-signed)",
          },
        },
        schemas: {
          ErrorResponse: {
            type: "object",
            properties: { error: { type: "string" } },
            required: ["error"],
          },
        },
      },
      security: [{ bearerAuth: [] }],
      tags: [
        { name: "Auth", description: "Staff authentication (login, register, me)" },
        { name: "Customer Auth", description: "Customer portal authentication" },
        { name: "Public", description: "Unauthenticated endpoints (booking config, submit, tracking)" },
        { name: "Customers", description: "Customer CRUD" },
        { name: "Jobs", description: "Work orders (jobs) lifecycle" },
        { name: "Appointments", description: "Scheduling & technician dispatch" },
        { name: "Line Items", description: "Job line items (labor, parts, materials)" },
        { name: "Invoices", description: "Invoicing & payments" },
        { name: "Estimates", description: "Customer estimates & approval flow" },
        { name: "Portal", description: "Customer portal links & sessions" },
        { name: "Messages", description: "Email/SMS message logs & templates" },
        { name: "Documents", description: "File uploads & generated PDFs" },
        { name: "Activities", description: "Audit/activity log" },
        { name: "Sync", description: "Mobile offline sync endpoints" },
        { name: "Users", description: "Team members & roles" },
        { name: "Equipment", description: "Customer equipment registry" },
        { name: "Diagnostics", description: "Diagnostic sessions & outputs" },
        { name: "Voice Notes", description: "Audio notes on jobs" },
        { name: "Repair Brain", description: "AI-assisted troubleshooting" },
        { name: "Notifications", description: "In-app + push notifications" },
        { name: "Walkthroughs", description: "Guided onboarding walkthroughs" },
        { name: "Search", description: "Global search" },
        { name: "Plugins", description: "Plugin marketplace & webhooks" },
        { name: "Service Plans", description: "Recurring maintenance plans" },
        { name: "Org Settings", description: "Organization configuration" },
        { name: "Operations", description: "Platform operations (backup, maintenance)" },
      ],
    },
  });

  app.register(swaggerUi, {
    routePrefix: "/docs",
    uiConfig: { docExpansion: "list", deepLinking: true },
    staticCSP: true,
    transformSpecification: (swaggerObject) => swaggerObject,
  });
  app.addHook("onRequest", unifiedSessionCookieAuthenticationHook);
  app.addHook("onSend", async (request, reply, payload) => {
    if (request.url.startsWith("/docs")) {
      applyDocsSecurityHeaders(reply);
    } else {
      applyApiSecurityHeaders(reply);
    }
    return payload;
  });
  const maintenance = options.maintenanceReader ?? maintenanceReaderFromEnvironment();
  const apiDrain = new WorkerDrainTracker(maintenance);
  const activeMutations = new WeakMap<object, () => void>();
  const releaseMutation = (request: object) => {
    activeMutations.get(request)?.();
    activeMutations.delete(request);
  };
  app.addHook("preHandler", async (request, reply) => {
    if (!isMutatingMethod(request.method)) return;
    const pathname = new URL(request.raw.url ?? request.url, "http://api.internal").pathname;
    if (isMaintenanceExempt(request.method, pathname)) return;
    const finish = apiDrain.begin();
    if (!finish) {
      return reply
        .header("Cache-Control", "no-store")
        .header("Retry-After", "30")
        .code(503)
        .send({
          error: "NNACT Pro is temporarily in maintenance mode. Please try again shortly.",
          retryable: true,
        });
    }
    activeMutations.set(request, finish);
  });
  app.addHook("onResponse", async (request) => releaseMutation(request));
  app.addHook("onRequestAbort", async (request) => releaseMutation(request));
  app.addHook("preHandler", environmentSessionHook);
  app.addHook("preHandler", operationalAuthorizationGuard);
  app.addHook("preHandler", passwordChangeRequiredGuard);
  app.addHook("preHandler", diagnosticAuthoringGuard);
  app.addHook("preHandler", repairBrainAuthorizationGuard);
  addDeprecationHeader(LEGACY_API_BASE);
  registerResilienceHooks(app, { requestId: false });

  // Register versioned API routes (v1)
  app.register(healthRoutes, { prefix: withVersion(""), probes: options.healthProbes, timeoutMs: options.healthProbeTimeoutMs });
  app.get(withVersion("/internal/drain"), async () => apiDrain.status());
  app.register(registerModules, { prefix: withVersion("") });
  app.register(activityRoutes, { prefix: withVersion("/activities") });
  app.register(operationRoutes, {
    prefix: withVersion("/operations"),
    client:
      options.operationsClient ??
      createOperationsClient({
        baseUrl:
          process.env.OPERATIONS_CONTROLLER_URL ?? "http://operations-controller:3010",
        secretFile:
          process.env.OPERATIONS_CONTROLLER_SECRET_FILE ??
          "/run/secrets/openfieldpro_operations_controller",
      }),
  });

  // Legacy (unversioned) routes — deprecated, redirect with headers
  app.register(healthRoutes, { prefix: withLegacy(""), probes: options.healthProbes, timeoutMs: options.healthProbeTimeoutMs });
  app.get(withLegacy("/internal/drain"), async () => apiDrain.status());
  app.register(registerModules, { prefix: withLegacy("") });
  app.register(activityRoutes, { prefix: withLegacy("/activities") });
  app.register(operationRoutes, {
    prefix: withLegacy("/operations"),
    client:
      options.operationsClient ??
      createOperationsClient({
        baseUrl:
          process.env.OPERATIONS_CONTROLLER_URL ?? "http://operations-controller:3010",
        secretFile:
          process.env.OPERATIONS_CONTROLLER_SECRET_FILE ??
          "/run/secrets/openfieldpro_operations_controller",
      }),
  });

  return app;
}

const isMain = import.meta.url === pathToFileURL(process.argv[1]).href;
if (isMain) {
  const port = Number(process.env.API_PORT ?? 3001);
  void (async () => {
    try {
      const app = await buildServer();
      await app.listen({ port, host: "0.0.0.0" });
      const shutdown = async () => {
        await closeDocumentPdfBrowser().catch(() => {});
        await app.close();
        process.exit(0);
      };
      process.on("SIGINT", () => void shutdown());
      process.on("SIGTERM", () => void shutdown());
    } catch (err) {
      console.error(err);
      process.exit(1);
    }
  })();
}
