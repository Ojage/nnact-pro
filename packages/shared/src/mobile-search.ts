
export type { CustomerSearchResponseDTO, MobileSearchCategory, MobileSearchResultItem, StaffSearchResponseDTO } from "./mobile-search.types.js";

export const MOBILE_SEARCH_CATEGORIES = [
  "service",
  "job",
  "customer",
  "invoice",
  "estimate",
  "appointment",
  "equipment",
  "repair_model",
  "repair_fault",
  "repair_part",
  "repair_procedure",
  "help",
] as const;

