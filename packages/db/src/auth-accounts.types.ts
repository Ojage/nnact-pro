import type { customerAccountLinks, customerAccounts } from "./auth-accounts.js";

export type CustomerAccount = typeof customerAccounts.$inferSelect;

export type CustomerAccountLink = typeof customerAccountLinks.$inferSelect;
