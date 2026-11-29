import type { JobDTO } from "@nnact/shared";

export type ViewMode = "week" | "day" | "month" | "tech" | "workweek";

export interface DayJobs {
  date: Date;
  key: string;
  label: string;
  jobs: JobDTO[];
  isToday: boolean;
  isCurrentMonth: boolean;
}

export interface DragState {
  job: JobDTO;
  sourceKey: string; /* empty for unscheduled → scheduled */
  pointerId: number;
  offsetX: number;
  offsetY: number;
  clientX: number;
  clientY: number;
  width: number;
}

export interface TechColumn {
  userId: string;
  userName: string;
  dayJobMap: Map<string, JobDTO[]>; /* dayKey → jobs */
}

export interface UndoEntry { jobId: string; oldIso: string | null; newIso: string; title: string }

export interface TimedJob { id: string; startAbs: number; endAbs: number; lane: number; totalLanes: number }
