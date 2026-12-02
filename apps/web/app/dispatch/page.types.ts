import type { AppointmentDTO } from "@/lib/redux/api";

export interface DispatchColumn {
  id: string;
  technicianId: string | null;
  title: string;
  subtitle: string;
  appointments: AppointmentDTO[];
}
