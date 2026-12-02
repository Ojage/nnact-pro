"use client";

import Link from "next/link";
import { useId, useState } from "react";
import { PLANS, ROI_ASSUMPTIONS, formatXaf, roiFor } from "./pricing-data";
import type { RoiField, RoiInputs } from "./pricing-data.types";
import styles from "./pricing.module.css";

const FIELDS: RoiField[] = [
  { key: "technicians", label: "Technicians", min: 1, max: 40, step: 1, unit: (v) => `${v}` },
  { key: "jobsPerTechnicianWeek", label: "Jobs per technician, per week", min: 2, max: 30, step: 1, unit: (v) => `${v}` },
  { key: "averageJobXaf", label: "Average job value", min: 5000, max: 200000, step: 5000, unit: (v) => formatXaf(v) },
  { key: "paperworkHoursDay", label: "Office hours on paperwork, per day", min: 1, max: 10, step: 1, unit: (v) => `${v} h` },
];

const proMonthly = PLANS.find((plan) => plan.id === "pro")?.monthlyXaf?.annual ?? 12500;

/** "See what you get back": a small, honest return-on-investment estimate. */
export function RoiCalculator() {
  const id = useId();
  const [inputs, setInputs] = useState<RoiInputs>({ technicians: 4, jobsPerTechnicianWeek: 8, averageJobXaf: 25000, paperworkHoursDay: 3 });
  const result = roiFor(inputs);
  const multiple = Math.max(1, Math.floor(result.totalXaf / proMonthly));

  return (
    <div className="grid gap-10 lg:grid-cols-[1.1fr_1fr] lg:items-center">
      <form className="grid gap-6" onSubmit={(event) => event.preventDefault()}>
        {FIELDS.map((field) => (
          <div key={field.key} className="grid gap-2">
            <div className="flex items-baseline justify-between gap-4">
              <label htmlFor={`${id}-${field.key}`} className="text-sm font-semibold text-[#151515]/80">
                {field.label}
              </label>
              <output htmlFor={`${id}-${field.key}`} className="text-sm font-black tabular-nums">
                {field.unit(inputs[field.key])}
              </output>
            </div>
            <input
              id={`${id}-${field.key}`}
              className={styles.range}
              type="range"
              min={field.min}
              max={field.max}
              step={field.step}
              value={inputs[field.key]}
              onChange={(event) => setInputs((current) => ({ ...current, [field.key]: Number(event.target.value) }))}
            />
          </div>
        ))}
      </form>

      <div className="rounded-2xl bg-white p-7 text-[#151515] shadow-[0_24px_70px_-40px_rgba(30,30,30,0.55)]" aria-live="polite">
        <p className="text-[11px] font-black uppercase tracking-[0.18em] text-[#5f5f5f]">Each month, about</p>
        <p className="mt-2 text-4xl font-black tracking-[-0.05em] tabular-nums sm:text-5xl">{formatXaf(result.totalXaf)}</p>
        <dl className="mt-6 grid gap-3 border-t border-[#efece5] pt-5 text-sm">
          <div className="flex justify-between gap-4">
            <dt className="text-[#5f5f5f]">Jobs no longer lost</dt>
            <dd className="font-bold tabular-nums">{formatXaf(result.recoveredXaf)}</dd>
          </div>
          <div className="flex justify-between gap-4">
            <dt className="text-[#5f5f5f]">Office time saved ({result.hoursSaved} h)</dt>
            <dd className="font-bold tabular-nums">{formatXaf(result.timeXaf)}</dd>
          </div>
          <div className="flex justify-between gap-4">
            <dt className="text-[#5f5f5f]">NNACT Pro, yearly plan</dt>
            <dd className="font-bold tabular-nums">{formatXaf(proMonthly)}</dd>
          </div>
        </dl>
        <p className="mt-5 rounded-xl bg-[#fff3b0] px-4 py-3 text-sm font-bold text-[#151515]">
          Pro pays for itself about {multiple}× over.
        </p>
        <Link href="/signup?plan=pro" className="mt-5 inline-flex h-11 w-full items-center justify-center rounded-full bg-[#151515] text-sm font-black text-white no-underline transition hover:bg-black active:scale-[0.98]">
          Start saving
        </Link>
        <p className="mt-4 text-xs leading-5 text-[#5f5f5f]">
          Estimate assumes {Math.round(ROI_ASSUMPTIONS.recoveredJobShare * 100)}% of jobs that used to slip are recovered, and a third of paperwork time is saved at{" "}
          {formatXaf(ROI_ASSUMPTIONS.officeHourXaf)} an hour.
        </p>
      </div>
    </div>
  );
}
