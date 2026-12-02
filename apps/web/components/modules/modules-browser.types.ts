import type { ModuleFilter, ModuleSort } from "@/lib/modules";

export type ModuleLayout = "grid" | "list";

export interface BrowserState {
  query: string;
  sections: string[];
  filter: ModuleFilter;
  sort: ModuleSort;
  layout: ModuleLayout;
}
