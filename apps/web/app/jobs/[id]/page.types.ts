import type { TABS } from "./tabs";

export interface Appointment {
  id: string;
  jobId: string;
  technicianId: string | null;
  startsAt: string;
  endsAt: string;
}

export type TabId = (typeof TABS)[number]["id"];
