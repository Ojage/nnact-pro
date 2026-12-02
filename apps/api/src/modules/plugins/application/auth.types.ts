export interface PluginAuth {
  orgId: string;
  installId: string | null;
  scopes: string[];
  tokenId: string;
}
