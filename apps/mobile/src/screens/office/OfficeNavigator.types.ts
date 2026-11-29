import type { DocumentKind } from "./EstimateDocument";

export type OfficeRoute =
  | { name: "home" }
  | { name: "dispatch" }
  | { name: "customers" }
  | { name: "customer"; customerId: string }
  | { name: "billing" }
  | { name: "estimate"; estimateId: string }
  | { name: "invoice"; invoiceId: string }
  | { name: "document"; kind: DocumentKind; documentId: string }
  | { name: "jobs" }
  | { name: "plans" }
  | { name: "finance" }
  | { name: "team" }
  | { name: "settings" }
  | { name: "reports" }
  | { name: "content" }
  | { name: "contentItem"; contentId: string }
  | { name: "contentDeliveries" }
  | { name: "contentAutomation" }
  | { name: "newsletter" };
