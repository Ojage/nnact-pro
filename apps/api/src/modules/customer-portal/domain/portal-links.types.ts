export interface GeneratedPortalToken {
  token: string;
  tokenHash: string;
  tokenPrefix: string;
}

export interface PortalLinkRecord {
  revokedAt: Date | string | null;
  expiresAt: Date | string | null;
}

export type PortalLinkStatus = "active" | "expired" | "revoked";
