import type { AGENT_SCOPES, AUTH_AUDIENCES } from "./auth.js";
import type { AgentId as CanonicalAgentId } from "./agent-registry.js";

export type AuthAudience = (typeof AUTH_AUDIENCES)[keyof typeof AUTH_AUDIENCES];

export interface StaffSessionUser {
  id: string;
  name: string;
  email: string;
  role: string;
  orgId: string;
  mustChangePassword?: boolean;
}

export type AgentScope = (typeof AGENT_SCOPES)[keyof typeof AGENT_SCOPES];

export interface AgentJwtClaims {
  aud: typeof AUTH_AUDIENCES.agent;
  agent_id?: CanonicalAgentId;
  agentId?: string;
  orgId: string;
  /** Primary scope; kept for the original single-scope Intake token. */
  scope: AgentScope;
  /** All scopes granted to this token; quoting needs three at once. */
  scopes?: AgentScope[];
}

export interface CustomerSessionUser {
  id: string;
  name: string;
  email: string;
}

export interface CustomerOrgLinkDTO {
  orgId: string;
  orgName: string;
  customerId: string;
  linkedVia: string;
}

export interface AuthTokenPairDTO {
  accessToken: string;
  refreshToken: string;
  expiresIn: number;
}

export interface StaffAuthResponseDTO extends AuthTokenPairDTO {
  user: StaffSessionUser;
  mustChangePassword?: boolean;
}

export interface CustomerAuthResponseDTO extends AuthTokenPairDTO {
  user: CustomerSessionUser;
  orgs: CustomerOrgLinkDTO[];
}
