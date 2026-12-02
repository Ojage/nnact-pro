import type { ReactNode } from "react";
import type { LucideIcon } from "lucide-react";

export type SortDir = "asc" | "desc";

export type Column<T> = {
  id: string;
  header: ReactNode;
  /** Plain-text header for announcements when `header` is not a string. */
  headerText?: string;
  cell: (row: T) => ReactNode;
  /** Value to sort on; columns without it are not sortable. */
  sortValue?: (row: T) => string | number | null | undefined;
  align?: "left" | "right";
  className?: string;
  headerClassName?: string;
  /** Hide below this breakpoint (keeps phone tables short). */
  hideBelow?: "sm" | "md" | "lg";
};

export type Facet<T> = {
  id: string;
  label: string;
  options: { value: string; label: string }[];
  value: (row: T) => string | null | undefined;
};

export type RowMenuItem =
  | { label: string; icon?: LucideIcon; onSelect: () => void; danger?: boolean; disabled?: boolean }
  | "separator";
