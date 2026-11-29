import type { CoreSearchResults } from "@/lib/redux/api";

export type Results = CoreSearchResults;

export interface SearchRow {
  id: string;
  label: string;
  sub?: string;
  badge?: string;
  icon: string;
  href: string;
  avatar?: string | null;
}

export interface SectionDef {
  key: string;
  label: string;
  icon: string;
  rows: SearchRow[];
}
