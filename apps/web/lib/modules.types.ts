import type { NavRole } from "@/lib/nav";

export type ModuleIconName =
  | "activity"
  | "agents"
  | "billing"
  | "book"
  | "calendar"
  | "chart"
  | "check"
  | "clipboard"
  | "command"
  | "credit-card"
  | "database"
  | "file"
  | "finance"
  | "grid"
  | "help"
  | "home"
  | "image"
  | "mail"
  | "megaphone"
  | "news"
  | "plug"
  | "search"
  | "settings"
  | "shield"
  | "sparkles"
  | "star"
  | "tools"
  | "trend"
  | "users"
  | "wallet"
  | "wrench";

export interface ModuleEntry {
  id: string;
  href: string;
  label: string;
  section: string;
  icon: ModuleIconName;
  description: string;
  keywords: string[];
  roles: readonly NavRole[];
}

export type ModuleFilter = "all" | "favorites" | "recent";

export type ModuleSort = "relevance" | "name" | "section";

export interface ModuleSearchOptions {
  query?: string;
  sections?: string[];
  filter?: ModuleFilter;
  sort?: ModuleSort;
  favorites?: string[];
  recent?: string[];
}

export interface ModuleSearchResult {
  entry: ModuleEntry;
  score: number;
}

export interface ModuleMeta {
  description: string;
  keywords: string[];
  icon: ModuleIconName;
}
