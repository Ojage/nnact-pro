import type { db } from "./index.js";

/** The application's database client. */
export type Database = typeof db;

/** A transaction opened with `db.transaction(...)`. */
export type Transaction = Parameters<Parameters<Database["transaction"]>[0]>[0];

/** Anything that can run queries: the client itself or an open transaction. */
export type Queryable = Database | Transaction;
