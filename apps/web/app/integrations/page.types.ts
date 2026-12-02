export interface CatalogEntry {
  id: string;
  slug: string;
  name: string;
  description: string | null;
  version: string;
  events: string[];
  scopes: string[];
  transform: string;
  firstParty: boolean;
  installed: boolean;
  installId: string | null;
  enabled: boolean;
}

export interface DeliveryEvent {
  id: string;
  installId: string;
  kind: string;
  status: string;
  responseStatus: number | null;
  error: string | null;
  createdAt: string;
}
