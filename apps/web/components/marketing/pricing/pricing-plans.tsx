"use client";

import Link from "next/link";
import { useState } from "react";
import { Check } from "lucide-react";
import { PLANS, approxUsd, formatXaf } from "./pricing-data";
import type { BillingCycle, PlanCardProps } from "./pricing-data.types";
import styles from "./pricing.module.css";

function PlanCard({ plan, cycle }: PlanCardProps) {
  const amount = plan.monthlyXaf?.[cycle] ?? null;
  const external = plan.cta.href.startsWith("mailto:");
  const buttonClass = plan.featured
    ? "bg-[#ffd400] text-[#151515] hover:bg-[#ffe45c]"
    : "bg-[#151515] text-white hover:bg-black";
  return (
    <li className={`relative flex flex-col rounded-2xl border bg-white p-6 pt-8 ${plan.featured ? "border-[#151515] shadow-[0_24px_70px_-40px_rgba(30,30,30,0.55)]" : "border-[#e7e4dc]"}`}>
      <span className={`absolute -top-3.5 left-6 rounded-full px-3 py-1 text-xs font-black shadow-sm ${plan.tagClass}`}>{plan.tag}</span>
      <h3 className="text-[11px] font-black uppercase tracking-[0.16em] text-[#5f5f5f]">{plan.audience}</h3>
      <p className="mt-4 flex flex-wrap items-baseline gap-x-2">
        <span className="text-4xl font-black tracking-[-0.05em] tabular-nums">{amount === null ? "Custom" : amount === 0 ? "0 XAF" : formatXaf(amount)}</span>
        {amount ? <span className="text-sm font-semibold text-[#5f5f5f]">{approxUsd(amount)}</span> : null}
      </p>
      <p className="mt-1 min-h-10 text-xs leading-5 text-[#5f5f5f]">{plan.priceNote[cycle]}</p>
      {external ? (
        <a href={plan.cta.href} className={`mt-4 inline-flex h-11 items-center justify-center rounded-full text-sm font-black no-underline transition active:scale-[0.98] ${buttonClass}`}>
          {plan.cta.label}
        </a>
      ) : (
        <Link href={plan.cta.href} className={`mt-4 inline-flex h-11 items-center justify-center rounded-full text-sm font-black no-underline transition active:scale-[0.98] ${buttonClass}`}>
          {plan.cta.label}
        </Link>
      )}
      <div className="mt-6 border-t border-[#efece5] pt-5">
        <p className="text-sm font-bold">{plan.listTitle}</p>
        <ul className="mt-3 grid gap-2.5">
          {plan.highlights.map((item) => (
            <li key={item} className="flex gap-2.5 text-sm leading-5 text-[#3a3a3a]">
              <Check className="mt-0.5 size-4 shrink-0 text-[#151515]" aria-hidden="true" />
              {item}
            </li>
          ))}
        </ul>
      </div>
      {plan.featured ? (
        <span className="absolute -bottom-3.5 left-1/2 -translate-x-1/2 whitespace-nowrap rounded-full bg-[#fff3b0] px-3 py-1 text-xs font-bold text-[#7a5b00]">Most companies start here</span>
      ) : null}
    </li>
  );
}

/** The billing switch and the four plan cards. */
export function PricingPlans() {
  const [cycle, setCycle] = useState<BillingCycle>("annual");
  return (
    <>
      <fieldset className={styles.cycle}>
        <legend className="sr-only">Billing</legend>
        <label>
          <input type="radio" name="billing-cycle" value="monthly" checked={cycle === "monthly"} onChange={() => setCycle("monthly")} />
          <span>Monthly</span>
        </label>
        <label>
          <input type="radio" name="billing-cycle" value="annual" checked={cycle === "annual"} onChange={() => setCycle("annual")} />
          <span>
            Yearly <small>2 months free</small>
          </span>
        </label>
      </fieldset>
      <ul className="mt-12 grid gap-8 text-left sm:grid-cols-2 lg:grid-cols-4 lg:gap-5">
        {PLANS.map((plan) => (
          <PlanCard key={plan.id} plan={plan} cycle={cycle} />
        ))}
      </ul>
    </>
  );
}
