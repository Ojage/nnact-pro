import type { CredentialStorePort } from "../ports/index.js";

export interface LinkedInDeps {
  credentialStore: CredentialStorePort;
  /** Overridable in tests; defaults to the official API base. */
  baseUrl?: string;
}
