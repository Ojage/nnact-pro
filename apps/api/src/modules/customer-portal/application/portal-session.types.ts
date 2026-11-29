import type { orgs, portalLinks } from "@nnact/db";
import type { PortalLinkScope, mergeBusinessSettings } from "@nnact/shared";

export interface ActivePortalLink {
  link: typeof portalLinks.$inferSelect;
  org: typeof orgs.$inferSelect;
  customer: { name: string; email: string | null; phone: string | null };
  settings: ReturnType<typeof mergeBusinessSettings>;
  scopes: PortalLinkScope[];
}
