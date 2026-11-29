import type { CredentialStorePort } from "./ports/index.js";
import type { WebsiteAdapterDeps } from "./adapters/website.js";

export interface RegistryDeps {
  credentialStore: CredentialStorePort;
  website: WebsiteAdapterDeps;
  fake?: boolean;
}

export interface ResolvedCredential {
  accessToken: string;
  accountId?: string | null;
  meta?: Record<string, unknown>;
}
