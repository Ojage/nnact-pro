/** The four moments of a technician's day that the scroll story walks through. */
export type StoryStepId = "request" | "dispatch" | "offline" | "paid";

/** The mockup's top-level views. */
export type DemoTab = "today" | "dispatch" | "invoices";

export interface StoryStep {
  id: StoryStepId;
  time: string;
  title: string;
  copy: string;
  /** The view the mockup opens when this step becomes active. */
  tab: DemoTab;
}

export type JobTone = "new" | "assigned" | "progress" | "travel" | "done";

export interface DemoJob {
  id: string;
  time: string;
  title: string;
  place: string;
  customer: string;
  technician: string | null;
  status: string;
  tone: JobTone;
}

export interface DemoTechnician {
  id: string;
  name: string;
  initials: string;
  skill: string;
}

export interface DemoInvoice {
  number: string;
  customer: string;
  amount: string;
}
