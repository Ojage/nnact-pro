import type { DemoInvoice, DemoJob, DemoTab, DemoTechnician, StoryStep } from "./hero-data.types";

export const STORY_STEPS: StoryStep[] = [
  {
    id: "request",
    time: "08:12",
    title: "A request comes in",
    copy: "A WhatsApp message about a warm cold room becomes a clean job with the customer, the site, and the details the office needs.",
    tab: "today",
  },
  {
    id: "dispatch",
    time: "08:20",
    title: "Dispatch in one move",
    copy: "The board shows who is free and qualified. One move assigns the visit, and the technician is on the way.",
    tab: "dispatch",
  },
  {
    id: "offline",
    time: "11:05",
    title: "Work continues offline",
    copy: "No signal in the cold room? Readings, photos and notes are saved on the phone and sync the moment the network returns.",
    tab: "today",
  },
  {
    id: "paid",
    time: "15:40",
    title: "Close the job and get paid",
    copy: "The finished visit becomes an invoice. The customer pays from their portal, and the office sees it right away.",
    tab: "invoices",
  },
];

export const TAB_LABELS: Record<DemoTab, string> = {
  today: "Today",
  dispatch: "Dispatch",
  invoices: "Invoices",
};

export const TECHNICIANS: DemoTechnician[] = [
  { id: "joseph", name: "Joseph N.", initials: "JN", skill: "Refrigeration" },
  { id: "aicha", name: "Aïcha B.", initials: "AB", skill: "Electrical" },
];

/** The new request that arrives in step one and is dispatched in step two. */
export const NEW_JOB: DemoJob = {
  id: "cold-room",
  time: "09:00",
  title: "Cold room temperature fault",
  place: "Molyko Market",
  customer: "Fresh Catch Ltd",
  technician: null,
  status: "New request",
  tone: "new",
};

export const SCHEDULE: DemoJob[] = [
  {
    id: "split-ac",
    time: "11:30",
    title: "Split AC installation",
    place: "Buea Town",
    customer: "Mrs Ekane",
    technician: "aicha",
    status: "Assigned",
    tone: "assigned",
  },
  {
    id: "generator",
    time: "14:00",
    title: "Generator service",
    place: "Mile 17",
    customer: "Mile 17 Clinic",
    technician: "aicha",
    status: "Scheduled",
    tone: "assigned",
  },
];

export const INVOICE: DemoInvoice = {
  number: "INV-1042",
  customer: "Fresh Catch Ltd",
  amount: "XAF 124,000",
};

/** How long each automatic beat of the demo waits, in milliseconds. */
export const BEATS = {
  requestArrives: 1100,
  jobAssigned: 1500,
  syncStarts: 2600,
  syncDone: 4600,
  invoicePaid: 1800,
} as const;
