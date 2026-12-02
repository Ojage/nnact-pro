import type { api } from "@/lib/api";

export type Jobs = Awaited<ReturnType<typeof api.jobs>>;

export type Equipment = Awaited<ReturnType<typeof api.equipment>>;
