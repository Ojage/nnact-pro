import type { ReactNode } from "react";
import type { LucideIcon } from "lucide-react";

export type SummaryItem = {
  label: string;
  value: ReactNode;
  icon?: LucideIcon;
  /** One short line under the number, in words. */
  note?: ReactNode;
  href?: string;
  /** 0..1 share shown as a thin meter under the number. */
  meter?: number;
  /** Puts a warning mark on the note. */
  attention?: boolean;
};
