export type ReadinessLevel = "ok" | "warn" | "blocked";

export interface EnvReadinessItem {
  id: string;
  level: ReadinessLevel;
  label: string;
  detail: string;
}
