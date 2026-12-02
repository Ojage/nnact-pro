import type { CustomerJwtClaims } from "../../../../platform/auth/credentials.js";
import type { customerAccountLinks, customerAccounts, customers, orgs } from "@nnact/db";
import type { CurrencyCode } from "@nnact/shared";

export type CustomerContext = {
  claims: CustomerJwtClaims;
  account: typeof customerAccounts.$inferSelect;
  link: typeof customerAccountLinks.$inferSelect;
  customer: typeof customers.$inferSelect;
  org: typeof orgs.$inferSelect;
  currency: CurrencyCode;
};

export type PortalNotification = {
  id: string;
  kind: string;
  title: string;
  body: string | null;
  link: string | null;
  createdAt: string;
  read: boolean;
};
