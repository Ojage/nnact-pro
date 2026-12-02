import type { CredentialStorePort } from "../ports/index.js";

export interface FacebookDeps {
  credentialStore: CredentialStorePort;
  baseUrl?: string;
  graphVersion?: string;
}
