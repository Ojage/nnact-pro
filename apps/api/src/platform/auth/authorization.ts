import type { FastifyReply, FastifyRequest } from "fastify";
import type { JwtClaims, StaffJwtClaims } from "./credentials.js";
import { isStaffClaims } from "./credentials.js";
import type { UserRole } from "./authorization.types.js";
export type { UserRole } from "./authorization.types.js";

export function isApproverRole(role: string): boolean {
  return role === "owner" || role === "dispatcher";
}

const OWNER_ONLY_WRITE_PREFIXES = [
  "/api/users",
  "/api/branches",
  "/api/org",
  "/api/plugins",
  "/api/connections",
  "/api/agents",
  "/api/invitations",
  "/api/environments/sandbox",
];

const OFFICE_WRITE_PREFIXES = [
  "/api/appointments",
  "/api/customers",
  "/api/estimates",
  "/api/invoices",
  "/api/catalog",
  "/api/service-plans",
  "/api/service-agreements",
  "/api/service-visits",
  "/api/recurring",
  "/api/reviews",
  "/api/content",
  "/api/equipment",
  "/api/growth",
];

const SECRETARY_WRITE_PREFIXES = [
  "/api/appointments",
  "/api/customers",
  "/api/estimates",
  "/api/invoices",
  "/api/service-plans",
  "/api/service-agreements",
  "/api/equipment",
];

const OWNER_AUTOMATION_WRITE_PREFIXES = ["/api/ai", "/api/newsletter"];

export function requiredRolesForRequest(method: string, rawUrl: string): UserRole[] | null {
  const rawPath = rawUrl.split("?")[0] ?? rawUrl;
  const path = rawPath.replace(/^\/api\/v\d+/i, "/api");
  if (path.startsWith("/api/webhooks/whatsapp") || path.startsWith("/api/agent/webhooks/whatsapp")) return null;
  if (path === "/api/agent" || path.startsWith("/api/agent/")) return null;
  if (path === "/api/operations" || path.startsWith("/api/operations/")) return ["owner"];
  if (["GET", "HEAD", "OPTIONS"].includes(method.toUpperCase())) return null;
  // Public: an invitation's secret token is the only credential.
  if (path === "/api/invitations/preview" || path === "/api/invitations/accept") return null;
  if (method.toUpperCase() === "PATCH" && /^\/api\/users\/[^/]+$/.test(path)) return null;
  if (
    (method.toUpperCase() === "POST" || method.toUpperCase() === "DELETE") &&
    /^\/api\/users\/[^/]+\/avatar$/.test(path)
  ) {
    return null;
  }
  if (OWNER_ONLY_WRITE_PREFIXES.some((prefix) => path === prefix || path.startsWith(`${prefix}/`))) {
    return ["owner"];
  }
  if (OWNER_AUTOMATION_WRITE_PREFIXES.some((prefix) => path === prefix || path.startsWith(`${prefix}/`))) {
    return ["owner"];
  }
  if (SECRETARY_WRITE_PREFIXES.some((prefix) => path === prefix || path.startsWith(`${prefix}/`))) {
    return ["owner", "dispatcher", "secretary"];
  }
  if (OFFICE_WRITE_PREFIXES.some((prefix) => path === prefix || path.startsWith(`${prefix}/`))) {
    return ["owner", "dispatcher"];
  }
  if (path === "/api/jobs" && method.toUpperCase() === "POST") {
    return ["owner", "dispatcher"];
  }
  return null;
}

export async function verifiedClaims(
  request: FastifyRequest,
  reply: FastifyReply,
): Promise<JwtClaims | null> {
  try {
    await request.jwtVerify();
    if (!isStaffClaims(request.user)) {
      await reply.code(401).send({ error: "staff session required" });
      return null;
    }
    const claims = request.user as StaffJwtClaims;
    if (!claims.orgId || !claims.userId || !["owner", "dispatcher", "secretary", "technician"].includes(claims.role)) {
      await reply.code(401).send({ error: "invalid authentication claims" });
      return null;
    }
    return claims;
  } catch {
    if (process.env.NODE_ENV !== "production" && !request.headers.authorization) {
      return { aud: "staff", userId: "development-owner", orgId: "development", role: "owner" };
    }
    await reply.code(401).send({ error: "authentication required" });
    return null;
  }
}

export async function operationalAuthorizationGuard(
  request: FastifyRequest,
  reply: FastifyReply,
): Promise<void> {
  const required = requiredRolesForRequest(request.method, request.url);
  if (!required) return;
  const claims = await verifiedClaims(request, reply);
  if (!claims || reply.sent) return;
  if (!required.includes(claims.role as UserRole)) {
    await reply.code(403).send({
      error: "insufficient role for this operation",
      requiredRoles: required,
    });
  }
}

export function technicianJobPatchAllowed(payload: Record<string, unknown>) {
  const keys = Object.keys(payload);
  return (
    keys.length === 1 &&
    keys[0] === "status" &&
    (payload.status === "in_progress" || payload.status === "completed")
  );
}

const CANONICAL_API_ONLY_SYNC_TABLES = new Set(["invoices", "payments", "estimates"]);
const TECHNICIAN_SYNC_TABLES = new Set(["jobs", "line_items"]);

export function roleCanSyncOperation(
  role: UserRole,
  operation: { table: string; type: string; payload: Record<string, unknown> },
) {
  if (CANONICAL_API_ONLY_SYNC_TABLES.has(operation.table)) return false;
  if (role === "secretary") return false;
  if (role === "owner" || role === "dispatcher") return true;
  if (!TECHNICIAN_SYNC_TABLES.has(operation.table)) return false;
  if (operation.table === "jobs") {
    return operation.type === "update" && technicianJobPatchAllowed(operation.payload);
  }
  return operation.table === "line_items" && ["create", "update", "delete"].includes(operation.type);
}
