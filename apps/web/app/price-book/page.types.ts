export interface CatalogItem {
  id: string;
  categoryId: string;
  name: string;
  description?: string | null;
  priceCents: number;
  active: boolean;
}

export interface CatalogCategory {
  id: string;
  name: string;
  description?: string | null;
}
