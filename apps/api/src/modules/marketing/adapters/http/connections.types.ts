export interface OAuthConfig {
  clientId: string;
  clientSecret: string | null;
  authorizeUrl: string;
  tokenUrl: string;
  scope: string;
}

export interface MetaPageSummary {
  id: string;
  name: string;
  picture?: string | null;
  tasks: string[];
  canPublish: boolean;
}

export interface StoredMetaPage extends MetaPageSummary {
  /** Long-lived Page access token. Encrypted at rest; never in plaintext. */
  accessToken: string;
  expiresAt: string | null;
}
