export interface RefIds {
  categoryId?: string | null;
  costCenterId?: string | null;
  jobId?: string | null;
  equipmentId?: string | null;
  employeeId?: string | null;
}

export interface ValidationOk {
  ok: true;
}

export interface ValidationErr {
  ok: false;
  error: string;
}
