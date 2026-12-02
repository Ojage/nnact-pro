export interface DispatchAppointment {
  id: string;
  jobId: string;
  technicianId: string | null;
  startsAt: string;
  endsAt: string;
}

export interface ApiErrorBody {
  error?: string;
  message?: string;
  conflict?: {
    appointmentId?: string;
    jobId?: string;
    startsAt?: string;
    endsAt?: string;
  };
}
