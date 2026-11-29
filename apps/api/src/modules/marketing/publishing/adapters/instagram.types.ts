import type { CredentialStorePort } from "../ports/index.js";

export interface InstagramDeps {
  credentialStore: CredentialStorePort;
  baseUrl?: string;
  graphVersion?: string;
}
