import type { db } from "../index.js";

export type CatalogItemDef = { name: string; description: string };

export type CatalogCategoryDef = {
  id: string;
  name: string;
  description: string;
  items: CatalogItemDef[];
};

export type DbClient = Pick<typeof db, "insert" | "delete">;
