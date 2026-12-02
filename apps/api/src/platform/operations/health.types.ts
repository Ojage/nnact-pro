import type { SQL } from "drizzle-orm";

export type ComponentStatus = "ok" | "failed" | "skipped";

export type ComponentName = "postgres" | "uploads" | "migrations" | "redis";

export type HealthProbe = () => Promise<void>;

export interface HealthProbes {
  postgres: HealthProbe;
  uploads: HealthProbe;
  migrations: HealthProbe;
  redis?: HealthProbe;
}

export type HealthSqlExecutor = (query: SQL) => Promise<unknown>;

export interface HealthReport {
  ok: boolean;
  components: Record<ComponentName, ComponentStatus>;
}
