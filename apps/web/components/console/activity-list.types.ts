import type { ReactNode } from "react";

export type ActivityEntry = { id: string; summary: ReactNode; createdAt: string; kind?: string };
