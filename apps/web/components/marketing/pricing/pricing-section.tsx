import Link from "next/link";
import { Check, Download, Globe, Laptop, Lock, Minus, ShieldCheck, Smartphone, WifiOff } from "lucide-react";
import { Reveal } from "@/components/marketing/reveal";
import { COMPARE, FAQ, PLANS, PLAN_ORDER, formatXaf } from "./pricing-data";
import type { CompareCellProps } from "./pricing-data.types";
import { PricingPlans } from "./pricing-plans";
import { RoiCalculator } from "./roi-calculator";
import styles from "./pricing.module.css";

const frame = "mx-auto w-[min(1180px,calc(100%-32px))]";

function Cell({ value }: CompareCellProps) {
  if (value === true) return <Check className="mx-auto size-4" aria-label="Included" />;
  if (value === false) return <Minus className="mx-auto size-4 text-[#c9c4b8]" aria-label="Not included" />;
  return <span className="text-sm font-semibold">{value}</span>;
}

/**
 * Pricing on the product page: plans, where it runs, a full comparison,
 * data promises, a return-on-investment estimate and questions.
 */
export function PricingSection() {
  const plansById = Object.fromEntries(PLANS.map((plan) => [plan.id, plan]));
  return (
    <section id="pricing" aria-labelledby="pricing-heading" className="relative overflow-x-clip bg-[#fbf6ea] text-[#151515]">
      {/* Plans, over the sign-in page's hills */}
      <div className="relative pb-24 pt-24">
        <img src="/brand/signin/landscape.svg" alt="" aria-hidden="true" className="pointer-events-none absolute inset-x-0 bottom-0 h-[46%] w-full select-none object-cover object-bottom opacity-80" />
        <div className={`relative ${frame} text-center`}>
          <Reveal>
            <p className="text-[11px] font-black uppercase tracking-[0.22em] text-[#5f5f5f]">Pricing</p>
            <h2 id="pricing-heading" className="mx-auto mt-3 max-w-3xl text-5xl font-black leading-[0.98] tracking-[-0.06em] sm:text-6xl">
              One price for your{" "}
              <span className="box-decoration-clone bg-[linear-gradient(transparent_62%,#ffd400_62%,#ffd400_92%,transparent_92%)] px-1">whole company.</span>
            </h2>
            <p className="mx-auto mt-5 max-w-xl text-lg leading-8 text-[#5f5f5f]">
              Start free with a small team. Paid plans are never per technician, per job or per branch: add everyone, and the price stays the same.
            </p>
          </Reveal>
          <div className="mt-9">
            <PricingPlans />
          </div>
          <p className="mt-10 text-sm text-[#5f5f5f]">
            Prices exclude VAT. <a href="#compare" className="font-bold text-[#151515] underline underline-offset-4">See every feature</a>
          </p>
        </div>
      </div>

      {/* Where it runs */}
      <div className={`${frame} py-6`}>
        <Reveal className="grid gap-8 rounded-[28px] bg-[#f3eedf] p-8 sm:p-12 lg:grid-cols-[1fr_1.4fr_auto] lg:items-center">
          <h3 className="text-4xl font-black leading-[1] tracking-[-0.05em]">
            Works where
            <br />
            you work.
          </h3>
          <ul className="grid gap-4 text-sm sm:grid-cols-2">
            <li className="flex gap-3">
              <Globe className="mt-0.5 size-5 shrink-0" aria-hidden="true" />
              <span>
                <strong className="block">Any browser</strong>
                <span className="text-[#5f5f5f]">The full console, nothing to install.</span>
              </span>
            </li>
            <li className="flex gap-3">
              <Laptop className="mt-0.5 size-5 shrink-0" aria-hidden="true" />
              <span>
                <strong className="block">Windows and Linux</strong>
                <span className="text-[#5f5f5f]">The desktop app for the front desk.</span>
              </span>
            </li>
            <li className="flex gap-3">
              <Smartphone className="mt-0.5 size-5 shrink-0" aria-hidden="true" />
              <span>
                <strong className="block">Android</strong>
                <span className="text-[#5f5f5f]">The technician app, built for the field.</span>
              </span>
            </li>
            <li className="flex gap-3">
              <WifiOff className="mt-0.5 size-5 shrink-0" aria-hidden="true" />
              <span>
                <strong className="block">Offline</strong>
                <span className="text-[#5f5f5f]">Keeps working through cuts, syncs after.</span>
              </span>
            </li>
          </ul>
          <Link href="/download" className="inline-flex h-12 items-center justify-center gap-2 rounded-full bg-[#151515] px-6 text-sm font-black text-white no-underline transition hover:bg-black active:scale-[0.98]">
            <Download className="size-4" aria-hidden="true" />
            Get the apps
          </Link>
        </Reveal>
      </div>

      {/* Compare */}
      <div id="compare" className={`${frame} scroll-mt-8 py-24`}>
        <Reveal className="text-center">
          <h3 className="text-5xl font-black leading-[1] tracking-[-0.06em]">Compare every plan.</h3>
          <p className="mt-4 text-[#5f5f5f]">Yearly prices, per company, per month.</p>
        </Reveal>
        <div className="mt-12 overflow-x-auto rounded-2xl border border-[#e7e4dc] bg-white">
          <table className="w-full min-w-[760px] border-collapse text-left">
            <caption className="sr-only">Features included in each NNACT Pro plan</caption>
            <thead className="sticky top-0 bg-white">
              <tr className="border-b border-[#e7e4dc]">
                <th scope="col" className="w-[34%] p-5 text-xl font-black tracking-[-0.03em]">
                  Start today
                </th>
                {PLAN_ORDER.map((id) => {
                  const plan = plansById[id];
                  const amount = plan?.monthlyXaf?.annual;
                  return (
                    <th key={id} scope="col" className="p-5 text-center align-bottom">
                      <span className={`inline-block rounded-full px-2.5 py-0.5 text-[11px] font-black ${plan?.tagClass ?? ""}`}>{plan?.tag}</span>
                      <span className="mt-2 block text-lg font-black tabular-nums">{amount === undefined ? "Custom" : amount === 0 ? "0 XAF" : formatXaf(amount)}</span>
                    </th>
                  );
                })}
              </tr>
            </thead>
            {COMPARE.map((group) => (
              <tbody key={group.title}>
                <tr>
                  <th scope="colgroup" colSpan={5} className="bg-[#fbf6ea] px-5 pb-2 pt-6 text-sm font-black">
                    {group.title}
                  </th>
                </tr>
                {group.rows.map((row) => (
                  <tr key={row.label} className="border-t border-[#efece5]">
                    <th scope="row" className="p-5 text-sm font-semibold">
                      {row.label}
                      {row.hint ? <span className="mt-1 block text-xs font-normal text-[#5f5f5f]">{row.hint}</span> : null}
                    </th>
                    {PLAN_ORDER.map((id) => (
                      <td key={id} className="p-5 text-center">
                        <Cell value={row.values[id]} />
                      </td>
                    ))}
                  </tr>
                ))}
              </tbody>
            ))}
          </table>
        </div>
      </div>

      {/* Data promises */}
      <div className={`${frame} pb-24`}>
        <Reveal className="grid gap-8 rounded-[28px] border border-[#e7e4dc] bg-white p-8 sm:p-12 lg:grid-cols-[1fr_1.5fr] lg:items-center">
          <h3 className="text-4xl font-black leading-[1] tracking-[-0.05em]">
            Your data stays yours.
            <span className="block text-[#5f5f5f]">On every plan.</span>
          </h3>
          <ul className="grid gap-5 text-sm sm:grid-cols-3">
            <li>
              <Lock className="size-5" aria-hidden="true" />
              <strong className="mt-3 block">Encrypted and backed up</strong>
              <span className="text-[#5f5f5f]">Encrypted in transit and in backups, with copies kept every day.</span>
            </li>
            <li>
              <ShieldCheck className="size-5" aria-hidden="true" />
              <strong className="mt-3 block">No tracking</strong>
              <span className="text-[#5f5f5f]">No telemetry, no ads, and no selling of customer data.</span>
            </li>
            <li>
              <Download className="size-5" aria-hidden="true" />
              <strong className="mt-3 block">Export any time</strong>
              <span className="text-[#5f5f5f]">Stop paying and keep everything. Nothing is deleted or held back.</span>
            </li>
          </ul>
        </Reveal>
      </div>

      {/* Return on investment */}
      <div className="rounded-t-[40px] bg-[#ffd400] py-24">
        <div className={frame}>
          <Reveal className="mb-12 text-center">
            <p className="text-[11px] font-black uppercase tracking-[0.22em]">Return on investment</p>
            <h3 className="mx-auto mt-3 max-w-2xl text-5xl font-black leading-[1] tracking-[-0.06em]">See what NNACT Pro gives back.</h3>
          </Reveal>
          <RoiCalculator />
        </div>
      </div>

      {/* Questions */}
      <div className="bg-[#fbf6ea] py-24">
        <div className={`${frame} grid gap-10 lg:grid-cols-[1fr_2fr]`}>
          <Reveal>
            <p className="text-[11px] font-black uppercase tracking-[0.22em] text-[#5f5f5f]">Questions</p>
            <h3 id="pricing-faq" className="mt-3 text-5xl font-black leading-[1] tracking-[-0.06em]">
              You might be wondering.
            </h3>
          </Reveal>
          <div className={styles.faq} role="group" aria-labelledby="pricing-faq">
            {FAQ.map((item) => (
              <details key={item.question}>
                <summary>{item.question}</summary>
                <p className="pb-6 pl-[34px] leading-7 text-[#5f5f5f]">{item.answer}</p>
              </details>
            ))}
          </div>
        </div>
      </div>
    </section>
  );
}
