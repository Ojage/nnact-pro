import type { FastifyRequest } from "fastify";
import { db, orgs } from "@nnact/db";
import type { JwtClaims, StaffJwtClaims } from "../auth/credentials.js";
import { isStaffClaims } from "../auth/credentials.js";

export async function resolveOrgId(req: FastifyRequest): Promise<string> {
  try {
    await req.jwtVerify();
    if (!isStaffClaims(req.user)) {
      throw Object.assign(new Error("staff session required"), { statusCode: 401 });
    }
    const claims = req.user as StaffJwtClaims;
    if (claims.orgId) return claims.orgId;
  } catch {
    /* no/invalid token — fall through to dev fallbacks */
  }

  if (process.env.NODE_ENV === "production") {
    throw Object.assign(new Error("unauthorized"), { statusCode: 401 });
  }

  const header = req.headers["x-org-id"];
  if (typeof header === "string" && header) return header;
  const [first] = await db.select({ id: orgs.id }).from(orgs).limit(1);
  if (!first) throw new Error("No default organization is configured for this workspace.");
  return first.id;
}

export type { JwtClaims, StaffJwtClaims };
