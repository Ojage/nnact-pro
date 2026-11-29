export interface Appointment {
  id: string;
  jobId: string;
  technicianId: string | null;
  startsAt: string;
  endsAt: string;
}

export interface DiagnosticListItem {
  session: {
    id: string;
    jobId: string;
    status: string;
    customerComplaint?: string | null;
    updatedAt: string;
  };
  equipment: {
    id: string;
    type: string;
    make?: string | null;
    model?: string | null;
    serialNumber?: string | null;
  };
  workflow: {
    id: string;
    name: string;
    supportStatus: string;
  } | null;
}
