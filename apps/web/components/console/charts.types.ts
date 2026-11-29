export type ColumnDatum = { label: string; value: number; detail?: string };

export type MeterRow = {
  id: string;
  label: string;
  value: number;
  /** The whole the value is measured against (a plan or a cap). */
  of?: number;
  valueText: string;
  level?: "ok" | "warning" | "critical";
  href?: string;
};
