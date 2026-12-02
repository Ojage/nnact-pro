"use client";

import { useEffect, useId, useRef, useState, type KeyboardEvent } from "react";
import { CheckCircle2, CloudOff, MapPin, RefreshCw, Smartphone, Wallet } from "lucide-react";
import { BEATS, INVOICE, NEW_JOB, SCHEDULE, STORY_STEPS, TAB_LABELS, TECHNICIANS } from "./hero-data";
import type { DemoJob, DemoTab, JobTone, StoryStepId } from "./hero-data.types";
import type { DemoState, DemoTabsProps, HeroDemoProps, SyncState } from "./hero-demo.types";

const TABS: DemoTab[] = ["today", "dispatch", "invoices"];
const ORDER: StoryStepId[] = ["request", "dispatch", "offline", "paid"];

const TONE_CLASS: Record<JobTone, string> = {
  new: "bg-[#fff4b8] text-[#6b5200]",
  assigned: "bg-[#eef1ff] text-[#3048a8]",
  progress: "bg-[#fff1e0] text-[#9a4a00]",
  travel: "bg-[#e7f6ee] text-[#17663c]",
  done: "bg-[#e7f6ee] text-[#17663c]",
};

/** How many automatic beats each step has; reduced motion jumps to the last. */
const BEAT_COUNT: Record<StoryStepId, number> = { request: 1, dispatch: 1, offline: 2, paid: 1 };

function stateFor(step: StoryStepId, beat: number): DemoState {
  const at = ORDER.indexOf(step);
  const sync: SyncState = at < 2 ? "none" : at > 2 ? "synced" : beat === 0 ? "local" : beat === 1 ? "syncing" : "synced";
  return {
    requestArrived: at > 0 || beat >= 1,
    assigned: at > 1 || (at === 1 && beat >= 1),
    sync,
    paid: at === 3 && beat >= 1,
  };
}

/** The cold-room job as it looks at this point in the day. */
function coldRoomJob(step: StoryStepId, state: DemoState): DemoJob {
  if (step === "paid") return { ...NEW_JOB, technician: "joseph", status: "Completed", tone: "done" };
  if (step === "offline") return { ...NEW_JOB, technician: "joseph", status: "In progress", tone: "progress" };
  if (state.assigned) return { ...NEW_JOB, technician: "joseph", status: "On the way", tone: "travel" };
  return NEW_JOB;
}

/** Runs a state change inside a view transition where supported, so moved cards glide. */
function withTransition(update: () => void, animate: boolean): void {
  if (animate && typeof document !== "undefined" && "startViewTransition" in document) {
    document.startViewTransition(update);
  } else {
    update();
  }
}

function DemoTabs({ tab, onChange, idPrefix }: DemoTabsProps) {
  const refs = useRef<Array<HTMLButtonElement | null>>([]);
  const onKeyDown = (event: KeyboardEvent<HTMLButtonElement>, index: number) => {
    const last = TABS.length - 1;
    const next =
      event.key === "ArrowRight" ? (index === last ? 0 : index + 1)
      : event.key === "ArrowLeft" ? (index === 0 ? last : index - 1)
      : event.key === "Home" ? 0
      : event.key === "End" ? last
      : null;
    if (next === null) return;
    event.preventDefault();
    onChange(TABS[next]);
    refs.current[next]?.focus();
  };
  return (
    <div role="tablist" aria-label="Preview views" className="flex gap-1">
      {TABS.map((id, index) => {
        const selected = id === tab;
        return (
          <button
            key={id}
            ref={(node) => {
              refs.current[index] = node;
            }}
            type="button"
            role="tab"
            id={`${idPrefix}-tab-${id}`}
            aria-selected={selected}
            tabIndex={selected ? 0 : -1}
            onClick={() => onChange(id)}
            onKeyDown={(event) => onKeyDown(event, index)}
            className="relative rounded-md px-3 py-1.5 text-[12px] font-semibold text-[#5f5f5f] outline-none transition-colors hover:bg-[#f3f1ec] hover:text-[#151515] focus-visible:ring-2 focus-visible:ring-[#9c7400] aria-selected:text-[#151515] aria-selected:after:absolute aria-selected:after:inset-x-2 aria-selected:after:-bottom-[7px] aria-selected:after:border-b-[3px] aria-selected:after:border-[#ffd400]"
          >
            {TAB_LABELS[id]}
          </button>
        );
      })}
    </div>
  );
}

function StatusChip({ job }: { job: DemoJob }) {
  return <span className={`shrink-0 rounded-full px-2 py-0.5 text-[10px] font-bold ${TONE_CLASS[job.tone]}`}>{job.status}</span>;
}

function SyncBanner({ sync }: { sync: SyncState }) {
  if (sync === "none") return null;
  const copy =
    sync === "local" ? { icon: CloudOff, text: "Offline · 3 changes saved on Joseph's phone", tone: "bg-[#f3f1ec] text-[#3a3a3a]" }
    : sync === "syncing" ? { icon: RefreshCw, text: "Back online · syncing 3 changes…", tone: "bg-[#fff4b8] text-[#6b5200]" }
    : { icon: CheckCircle2, text: "All changes synced · photos and readings attached", tone: "bg-[#e7f6ee] text-[#17663c]" };
  const Icon = copy.icon;
  return (
    <p role="status" className={`mb-3 flex items-center gap-2 rounded-lg px-3 py-2 text-[11px] font-semibold ${copy.tone}`}>
      <Icon className={`size-3.5 shrink-0 ${sync === "syncing" ? "motion-safe:animate-spin" : ""}`} aria-hidden="true" />
      {copy.text}
    </p>
  );
}

export function HeroDemo({ step, paused, reducedMotion }: HeroDemoProps) {
  const idPrefix = useId();
  const stepData = STORY_STEPS.find((s) => s.id === step) ?? STORY_STEPS[0];
  const [tab, setTab] = useState<DemoTab>(stepData.tab);
  const [beat, setBeat] = useState(0);
  const [selectedId, setSelectedId] = useState<string | null>(null);

  // A new step opens its own view and replays its beats from the start.
  useEffect(() => {
    setTab(stepData.tab);
    setSelectedId(null);
    setBeat(reducedMotion ? BEAT_COUNT[step] : 0);
  }, [step, stepData.tab, reducedMotion]);

  // Automatic beats: the request arrives, the job is assigned, the phone syncs, the invoice is paid.
  useEffect(() => {
    if (paused || reducedMotion || beat >= BEAT_COUNT[step]) return;
    const delay =
      step === "request" ? BEATS.requestArrives
      : step === "dispatch" ? BEATS.jobAssigned
      : step === "paid" ? BEATS.invoicePaid
      : beat === 0 ? BEATS.syncStarts
      : BEATS.syncDone - BEATS.syncStarts;
    const timer = window.setTimeout(() => withTransition(() => setBeat((b) => b + 1), !reducedMotion), delay);
    return () => window.clearTimeout(timer);
  }, [step, beat, paused, reducedMotion]);

  const state = stateFor(step, beat);
  const coldRoom = coldRoomJob(step, state);
  const jobs = state.requestArrived ? [coldRoom, ...SCHEDULE] : SCHEDULE;
  const selected = jobs.find((job) => job.id === selectedId) ?? jobs[0];
  const technicianName = (id: string | null) => TECHNICIANS.find((t) => t.id === id)?.name ?? "Not assigned";

  return (
    <div className="overflow-hidden rounded-[20px] border border-[#e7e4dc] bg-white text-left shadow-[0_30px_80px_-40px_rgba(30,30,30,0.35)]">
      <div className="flex items-center gap-3 border-b border-[#efece5] px-4 pt-3 pb-[6px]">
        <span className="flex items-center gap-2 pb-1 text-[12px] font-bold text-[#151515]">
          <span className="size-5 rounded-md bg-[#ffd400]" aria-hidden="true" />
          <span className="hidden sm:inline">NNACT Pro</span>
        </span>
        <DemoTabs
          tab={tab}
          idPrefix={idPrefix}
          onChange={(next) => withTransition(() => setTab(next), !reducedMotion)}
        />
        <span className="ml-auto hidden items-center gap-1.5 pb-1 text-[11px] font-semibold text-[#6b6b6b] sm:flex">
          <span className="size-1.5 rounded-full bg-[#2e9e5b]" aria-hidden="true" />
          Main Branch
        </span>
      </div>

      <div className="min-h-[300px] p-4 sm:min-h-[360px] sm:p-5">
        {tab === "today" ? (
          <div role="tabpanel" aria-labelledby={`${idPrefix}-tab-today`} className="grid gap-4 md:grid-cols-[minmax(0,1fr)_200px]">
            <div className="min-w-0">
              <SyncBanner sync={state.sync} />
              <p className="text-[11px] font-bold uppercase tracking-[0.14em] text-[#8a6a00]">Today · {stepData.time}</p>
              <ul className="mt-2 grid gap-1.5" aria-label="Today's visits">
                {jobs.map((job) => {
                  const active = job.id === selected?.id;
                  return (
                    <li key={job.id} style={{ viewTransitionName: `job-${job.id}` }}>
                      <button
                        type="button"
                        onMouseEnter={() => setSelectedId(job.id)}
                        onFocus={() => setSelectedId(job.id)}
                        onClick={() => setSelectedId(job.id)}
                        aria-pressed={active}
                        className={`flex w-full items-center gap-3 rounded-xl border px-3 py-2.5 text-left outline-none transition-colors focus-visible:ring-2 focus-visible:ring-[#9c7400] ${
                          active ? "border-[#ffd400] bg-[#fffbea]" : "border-[#efece5] bg-white hover:bg-[#fafaf7]"
                        } ${job.id === NEW_JOB.id && step === "request" ? "motion-safe:animate-[hero-arrive_0.6s_ease-out]" : ""}`}
                      >
                        <span className="w-10 text-[11px] font-bold text-[#6b6b6b]">{job.time}</span>
                        <span className="min-w-0 flex-1">
                          <span className="block truncate text-[12px] font-semibold text-[#151515]">{job.title}</span>
                          <span className="mt-0.5 flex items-center gap-1 text-[10px] text-[#6b6b6b]">
                            <MapPin className="size-2.5" aria-hidden="true" />
                            {job.place}
                          </span>
                        </span>
                        <StatusChip job={job} />
                      </button>
                    </li>
                  );
                })}
              </ul>
            </div>
            {selected ? (
              <aside aria-label="Selected visit" className="hidden rounded-xl border border-[#efece5] bg-[#fafaf7] p-3 md:block">
                <p className="text-[10px] font-bold uppercase tracking-[0.14em] text-[#6b6b6b]">Visit</p>
                <p className="mt-1 text-[13px] font-bold leading-snug text-[#151515]">{selected.title}</p>
                <dl className="mt-3 grid gap-2 text-[11px]">
                  <div>
                    <dt className="text-[#6b6b6b]">Customer</dt>
                    <dd className="font-semibold text-[#151515]">{selected.customer}</dd>
                  </div>
                  <div>
                    <dt className="text-[#6b6b6b]">Technician</dt>
                    <dd className="font-semibold text-[#151515]">{technicianName(selected.technician)}</dd>
                  </div>
                  <div>
                    <dt className="text-[#6b6b6b]">Status</dt>
                    <dd className="mt-0.5"><StatusChip job={selected} /></dd>
                  </div>
                </dl>
                {selected.id === NEW_JOB.id && state.sync !== "none" ? (
                  <p className="mt-3 flex items-center gap-1.5 text-[10px] font-semibold text-[#6b6b6b]">
                    <Smartphone className="size-3" aria-hidden="true" />
                    {state.sync === "synced" ? "4 photos · 2 readings synced" : "4 photos · 2 readings on the phone"}
                  </p>
                ) : null}
              </aside>
            ) : null}
          </div>
        ) : null}

        {tab === "dispatch" ? (
          <div role="tabpanel" aria-labelledby={`${idPrefix}-tab-dispatch`}>
            <p className="text-[11px] font-bold uppercase tracking-[0.14em] text-[#8a6a00]">Dispatch board · {stepData.time}</p>
            <div className="mt-3 grid gap-3 sm:grid-cols-3">
              {[{ id: null, name: "Not assigned", initials: "?", skill: "Needs a technician" }, ...TECHNICIANS].map((lane) => {
                const laneJobs = jobs.filter((job) => (job.id === NEW_JOB.id ? (state.assigned ? "joseph" : null) : job.technician) === lane.id);
                return (
                  <section key={lane.id ?? "unassigned"} aria-label={lane.name} className="rounded-xl border border-[#efece5] bg-[#fafaf7] p-2.5">
                    <header className="mb-2 flex items-center gap-2">
                      <span className={`grid size-6 place-items-center rounded-full text-[10px] font-bold ${lane.id ? "bg-[#151515] text-[#ffd400]" : "bg-[#e7e4dc] text-[#6b6b6b]"}`}>
                        {lane.initials}
                      </span>
                      <span className="min-w-0">
                        <span className="block truncate text-[11px] font-bold text-[#151515]">{lane.name}</span>
                        <span className="block truncate text-[9px] text-[#6b6b6b]">{lane.skill}</span>
                      </span>
                    </header>
                    <ul className="grid min-h-16 gap-1.5">
                      {laneJobs.map((job) => (
                        <li
                          key={job.id}
                          style={{ viewTransitionName: `lane-${job.id}` }}
                          className={`rounded-lg border bg-white p-2 ${job.id === NEW_JOB.id ? "border-[#ffd400]" : "border-[#efece5]"}`}
                        >
                          <p className="truncate text-[11px] font-semibold text-[#151515]">{job.title}</p>
                          <p className="mt-1 flex items-center justify-between gap-2 text-[10px] text-[#6b6b6b]">
                            {job.time}
                            <StatusChip job={job} />
                          </p>
                        </li>
                      ))}
                    </ul>
                  </section>
                );
              })}
            </div>
          </div>
        ) : null}

        {tab === "invoices" ? (
          <div role="tabpanel" aria-labelledby={`${idPrefix}-tab-invoices`}>
            <p className="text-[11px] font-bold uppercase tracking-[0.14em] text-[#8a6a00]">Invoices · {stepData.time}</p>
            <ul className="mt-2 grid gap-1.5" aria-label="Recent invoices">
              {[
                { ...INVOICE, status: state.paid ? "Paid · MTN MoMo" : step === "paid" ? "Sent · awaiting payment" : "Draft", fresh: true },
                { number: "INV-1041", customer: "Mrs Ekane", amount: "XAF 86,500", status: "Paid · cash", fresh: false },
                { number: "INV-1039", customer: "Mile 17 Clinic", amount: "XAF 275,500", status: "Paid · Orange Money", fresh: false },
              ].map((invoice) => (
                <li
                  key={invoice.number}
                  className={`flex items-center gap-3 rounded-xl border px-3 py-2.5 ${invoice.fresh ? "border-[#ffd400] bg-[#fffbea]" : "border-[#efece5]"}`}
                >
                  <Wallet className="size-4 shrink-0 text-[#8a6a00]" aria-hidden="true" />
                  <span className="min-w-0 flex-1">
                    <span className="block text-[12px] font-semibold text-[#151515]">{invoice.number}</span>
                    <span className="block truncate text-[10px] text-[#6b6b6b]">{invoice.customer}</span>
                  </span>
                  <span className="text-[12px] font-bold tabular-nums text-[#151515]">{invoice.amount}</span>
                  <span
                    className={`hidden shrink-0 rounded-full px-2 py-0.5 text-[10px] font-bold sm:inline ${
                      invoice.status.startsWith("Paid") ? "bg-[#e7f6ee] text-[#17663c]" : "bg-[#f3f1ec] text-[#3a3a3a]"
                    }`}
                  >
                    {invoice.status}
                  </span>
                </li>
              ))}
            </ul>
            {state.paid ? (
              <p
                role="status"
                className="mt-3 ml-auto flex w-fit items-center gap-2 rounded-xl bg-[#151515] px-3 py-2 text-[11px] font-semibold text-white motion-safe:animate-[hero-arrive_0.5s_ease-out]"
              >
                <CheckCircle2 className="size-4 text-[#ffd400]" aria-hidden="true" />
                Payment received · {INVOICE.amount}
              </p>
            ) : null}
          </div>
        ) : null}
      </div>
    </div>
  );
}
