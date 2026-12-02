export interface AppointmentWindow {
  startsAt: Date;
  endsAt: Date;
}

export interface AppointmentWindowPatch {
  startsAt?: string;
  endsAt?: string;
}

export type AppointmentWindowResult =
  | { ok: true; startsAt: Date; endsAt: Date }
  | { ok: false; error: string };
