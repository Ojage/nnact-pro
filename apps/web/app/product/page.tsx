import type { Metadata } from "next";
import Image from "next/image";
import Link from "next/link";
import {
  ArrowRight,
  Building2,
  CalendarCheck,
  Camera,
  CheckCircle2,
  ClipboardList,
  CreditCard,
  FileText,
  Gauge,
  MapPin,
  MessageSquare,
  Play,
  Route,
  Smartphone,
  Sparkles,
  Users,
} from "lucide-react";
import { NNACT_PRODUCT } from "@nnact/shared";
import { Reveal } from "@/components/marketing/reveal";
import { HeroStage } from "@/components/marketing/hero/hero-stage";
import { HeroStory } from "@/components/marketing/hero/hero-story";
import { PricingSection } from "@/components/marketing/pricing/pricing-section";
import { SITE_CONFIG, pageMetadata } from "@/lib/site-metadata";
import styles from "./product.module.css";

export const metadata: Metadata = pageMetadata({
  title: "Run every job",
  description: NNACT_PRODUCT.description,
  path: "/product",
});

const navigation = [
  { label: "Platform", href: "#platform" },
  { label: "Workflow", href: "#workflow" },
  { label: "Field app", href: "#field-app" },
  { label: "Branches", href: "#branches" },
  { label: "Pricing", href: "#pricing" },
];

const features = [
  {
    icon: CalendarCheck,
    title: "Dispatch without the guesswork",
    copy: "See today's board, schedule the right technician, and catch conflicts before they become a missed visit.",
  },
  {
    icon: Smartphone,
    title: "A field app built for the job",
    copy: "Technicians get the route, job history, photos, voice notes, and one-tap status updates on their phone.",
  },
  {
    icon: Sparkles,
    title: "Repair Brain remembers",
    copy: "Every verified symptom, measurement, and outcome becomes reusable field knowledge for the next visit.",
  },
  {
    icon: FileText,
    title: "Estimates and invoices that look right",
    copy: "Your logo, prices, taxes, terms, and approval trail flow into every document the customer receives.",
  },
  {
    icon: CreditCard,
    title: "Get paid without chasing",
    copy: "Share a secure portal link, take payment, send reminders, and keep the balance visible to the office.",
  },
  {
    icon: Building2,
    title: "Grow by branch, not by spreadsheet",
    copy: "Give each location its own work, people, and reporting while the owner keeps one clear view.",
  },
];

const workflow = [
  {
    icon: MessageSquare,
    title: "Capture the request",
    copy: "A call, message, or customer portal request becomes a clean job with the details the office needs.",
  },
  {
    icon: Route,
    title: "Dispatch the visit",
    copy: "Assign a technician, confirm the time, and keep the whole day visible in one board.",
  },
  {
    icon: Camera,
    title: "Document the work",
    copy: "Photos, voice notes, parts, measurements, and status changes stay attached to the job.",
  },
  {
    icon: CreditCard,
    title: "Close and get paid",
    copy: "Turn the completed visit into an estimate, invoice, payment link, and a customer who can see the history.",
  },
];

const trustPoints = [
  "Dispatch",
  "Field app",
  "Repair knowledge",
  "Estimates",
  "Invoicing",
  "Customer portal",
  "Preventive maintenance",
  "Branch controls",
];

export default function ProductPage() {
  return (
    <main className="overflow-x-clip bg-[#f7f6f2] text-[#151515]">
      <HeroStage className="overflow-x-clip bg-[#fafaf7] text-[#151515]">
        <header className="relative z-20 mx-auto flex h-20 w-[min(1180px,calc(100%-32px))] items-center justify-between">
          <Link href="/product" className="flex items-center gap-3 text-[#151515] no-underline">
            <Image
              src={SITE_CONFIG.productLogoPath}
              alt={NNACT_PRODUCT.name}
              width={38}
              height={38}
              priority
              className="size-9 rounded-xl object-contain"
            />
            <span className="text-[15px] font-black tracking-[-0.03em]">{NNACT_PRODUCT.name}</span>
          </Link>

          <nav className="hidden items-center gap-7 text-sm font-semibold md:flex" aria-label="Product">
            {navigation.map((item) => (
              <a key={item.href} href={item.href} className="text-[#5f5f5f] no-underline transition-colors hover:text-[#151515]">
                {item.label}
              </a>
            ))}
          </nav>

          <div className="flex items-center gap-2">
            <Link
              href="/login"
              className="hidden rounded-full px-4 py-2 text-sm font-semibold text-[#3a3a3a] no-underline transition-colors hover:bg-[#efece5] sm:inline-flex"
            >
              Sign in
            </Link>
            <Link
              href="/signup"
              className="inline-flex items-center gap-2 rounded-full bg-[#ffd400] px-4 py-2 text-sm font-black text-[#151515] no-underline transition hover:bg-[#ffe45c] active:scale-[0.98]"
            >
              Start free
              <ArrowRight className="size-4" aria-hidden="true" />
            </Link>
          </div>
        </header>

        <div className="relative mx-auto w-[min(1180px,calc(100%-32px))] pt-16 text-center sm:pt-20">
          <Reveal>
            <div className="mx-auto inline-flex items-center gap-2 rounded-full border border-[#e7e4dc] bg-white px-3 py-1.5 text-[11px] font-black uppercase tracking-[0.18em] text-[#5f5f5f]">
              <span className="size-1.5 rounded-full bg-[#ffd400]" />
              Built for technical service teams
            </div>
            <h1 className="mx-auto mt-7 max-w-5xl text-5xl font-black leading-[0.98] tracking-[-0.065em] sm:text-6xl lg:text-[5.75rem]">
              Every job. Every technician.
              <span className="mt-2 block">
                <span className="box-decoration-clone bg-[linear-gradient(transparent_62%,#ffd400_62%,#ffd400_92%,transparent_92%)] px-1">
                  One clear system.
                </span>
              </span>
            </h1>
            <p className="mx-auto mt-7 max-w-2xl text-lg leading-8 text-[#5f5f5f] sm:text-xl">
              NNACT Pro joins dispatch, field work, repair knowledge, billing, and customer follow-up so your team can
              stop stitching the day together with paper and chat.
            </p>
            <div className="mt-9 flex flex-wrap items-center justify-center gap-3">
              <Link
                href="/signup"
                className="inline-flex items-center gap-2 rounded-full bg-[#ffd400] px-6 py-3.5 text-sm font-black text-[#151515] no-underline transition hover:bg-[#ffe45c] active:scale-[0.98]"
              >
                Create your company
                <ArrowRight className="size-4" aria-hidden="true" />
              </Link>
              <Link
                href="/login"
                className="inline-flex items-center gap-2 rounded-full border border-[#e7e4dc] bg-white px-6 py-3.5 text-sm font-bold text-[#151515] no-underline transition-colors hover:bg-[#f3f1ec]"
              >
                <Play className="size-4" aria-hidden="true" />
                Sign in
              </Link>
            </div>
            <p className="mt-5 text-xs font-semibold text-[#6b6b6b]">Guided setup · No sales call required · Built for Cameroon</p>
          </Reveal>
        </div>

        <HeroStory />

        <div className="relative border-t border-[#e7e4dc] bg-white py-5">
          <div className="mx-auto flex w-[min(1180px,calc(100%-32px))] flex-wrap items-center justify-center gap-x-6 gap-y-3">
            <p className="text-[10px] font-black uppercase tracking-[0.2em] text-[#6b6b6b]">One workspace for</p>
            {trustPoints.map((item) => (
              <span key={item} className="text-[11px] font-bold text-[#3a3a3a]">
                {item}
              </span>
            ))}
          </div>
        </div>
      </HeroStage>

      <section id="platform" className="bg-[#f7f6f2] py-24">
        <div className="mx-auto w-[min(1180px,calc(100%-32px))]">
          <Reveal className="mx-auto max-w-3xl text-center">
            <p className="text-[11px] font-black uppercase tracking-[0.22em] text-[#8a6a00]">The platform</p>
            <h2 className="mt-4 text-4xl font-black leading-[1.03] tracking-[-0.05em] sm:text-5xl">
              Less chasing. More work getting done.
            </h2>
            <p className="mt-5 text-lg leading-8 text-[#606060]">
              The office, the technician, and the customer all see the same job. That is the whole idea.
            </p>
          </Reveal>

          <div className="mt-14 grid gap-4 md:grid-cols-2 lg:grid-cols-3">
            {features.map((feature, index) => {
              const Icon = feature.icon;
              return (
                <Reveal key={feature.title} delay={Math.min(index * 0.05, 0.25)}>
                  <article className="group flex h-full flex-col rounded-[24px] border border-black/[0.07] bg-white p-6 transition duration-300 hover:-translate-y-1 hover:border-[#d8b800] hover:shadow-[0_24px_60px_-32px_rgba(0,0,0,0.35)]">
                    <span className="flex size-11 items-center justify-center rounded-2xl bg-[#ffd400]/20 text-[#6f5700] transition group-hover:bg-[#ffd400] group-hover:text-[#151515]">
                      <Icon className="size-5" aria-hidden="true" />
                    </span>
                    <h3 className="mt-5 text-lg font-black tracking-[-0.03em]">{feature.title}</h3>
                    <p className="mt-2 flex-1 text-sm leading-6 text-[#626262]">{feature.copy}</p>
                  </article>
                </Reveal>
              );
            })}
          </div>
        </div>
      </section>

      <section id="workflow" className="border-y border-black/[0.07] bg-white py-24">
        <div className="mx-auto w-[min(1180px,calc(100%-32px))]">
          <div className="grid gap-10 lg:grid-cols-[.8fr_1.2fr] lg:items-start">
            <Reveal>
              <p className="text-[11px] font-black uppercase tracking-[0.22em] text-[#8a6a00]">The workflow</p>
              <h2 className="mt-4 text-4xl font-black leading-[1.03] tracking-[-0.05em] sm:text-5xl">
                From first message to verified outcome.
              </h2>
              <p className="mt-5 text-lg leading-8 text-[#606060]">
                Start with a customer request. Finish with a paid job and a record the next technician can trust.
              </p>
              <Link
                href="/signup"
                className="mt-8 inline-flex items-center gap-2 rounded-full bg-[#151515] px-5 py-3 text-sm font-black text-white no-underline transition hover:bg-black active:scale-[0.98]"
              >
                Start with your company
                <ArrowRight className="size-4" aria-hidden="true" />
              </Link>
            </Reveal>

            <div className="grid gap-3">
              {workflow.map((item, index) => {
                const Icon = item.icon;
                return (
                  <Reveal key={item.title} delay={index * 0.06}>
                    <article className="flex gap-4 rounded-[24px] border border-black/[0.07] bg-[#f7f6f2] p-5 transition hover:border-[#151515]/20 sm:p-6">
                      <div className="flex size-11 shrink-0 items-center justify-center rounded-2xl bg-[#151515] text-[#ffd400]">
                        <Icon className="size-5" aria-hidden="true" />
                      </div>
                      <div className="min-w-0">
                        <div className="flex items-center gap-3">
                          <span className="text-[10px] font-black uppercase tracking-[0.18em] text-[#8a6a00]">
                            {String(index + 1).padStart(2, "0")}
                          </span>
                          <h3 className="text-lg font-black tracking-[-0.03em]">{item.title}</h3>
                        </div>
                        <p className="mt-1.5 text-sm leading-6 text-[#606060]">{item.copy}</p>
                      </div>
                    </article>
                  </Reveal>
                );
              })}
            </div>
          </div>
        </div>
      </section>

      <section id="field-app" className="relative overflow-hidden bg-[#0b0d12] py-24 text-white">
        <div className={`pointer-events-none absolute inset-0 ${styles.grid}`} />
        <div className={`pointer-events-none absolute -right-32 top-1/2 h-96 w-96 -translate-y-1/2 rounded-full bg-[#ffd400]/15 blur-[120px] ${styles["phone-glow"]}`} />
        <div className="relative mx-auto grid w-[min(1180px,calc(100%-32px))] gap-14 lg:grid-cols-[1fr_.9fr] lg:items-center">
          <Reveal>
            <p className="text-[11px] font-black uppercase tracking-[0.22em] text-[#ffd400]">The field app</p>
            <h2 className="mt-4 max-w-2xl text-4xl font-black leading-[1.03] tracking-[-0.05em] sm:text-5xl">
              The office sees the job as it happens.
            </h2>
            <p className="mt-5 max-w-xl text-lg leading-8 text-white/60">
              No calling the dispatcher to ask what happened. Status, photos, voice notes, parts, and measurements are
              recorded against the same job the customer will see.
            </p>
            <div className="mt-8 grid gap-3 sm:grid-cols-2">
              {[
                "One-tap status updates",
                "Photos and voice notes",
                "Job history in the field",
                "Works with the branch you are in",
              ].map((item) => (
                <div key={item} className="flex items-center gap-2 text-sm font-semibold text-white/70">
                  <CheckCircle2 className="size-4 shrink-0 text-[#8ee8c4]" aria-hidden="true" />
                  {item}
                </div>
              ))}
            </div>
          </Reveal>

          <Reveal delay={0.1} className="relative mx-auto w-full max-w-sm">
            <div className="absolute -inset-10 rounded-full bg-[#ffd400]/10 blur-3xl" />
            <div className="relative rounded-[42px] border border-white/15 bg-[#161a22] p-2.5 shadow-[0_40px_100px_-20px_rgba(0,0,0,0.9)]">
              <div className="rounded-[34px] border border-white/10 bg-[#0b0d12] p-4">
                <div className="mx-auto mb-4 h-1.5 w-20 rounded-full bg-white/15" />
                <div className="flex items-center justify-between">
                  <div>
                    <p className="text-[9px] font-black uppercase tracking-[0.16em] text-[#ffd400]">Job #1042</p>
                    <p className="mt-1 text-sm font-black leading-5 text-white">Cold room temperature fault</p>
                  </div>
                  <div className="size-8 rounded-full bg-[#ffd400]/20" />
                </div>
                <div className="mt-4 rounded-xl border border-white/10 bg-white/[0.04] p-3">
                  <p className="flex items-center gap-1.5 text-[10px] text-white/40">
                    <MapPin className="size-3" aria-hidden="true" />
                    Molyko Market · 2.4 km away
                  </p>
                  <div className="mt-3 flex items-center gap-2">
                    <div className="h-1.5 flex-1 rounded-full bg-white/10">
                      <div className="h-1.5 w-2/3 rounded-full bg-[#ffd400]" />
                    </div>
                    <span className="text-[9px] font-bold text-white/45">On the way</span>
                  </div>
                </div>
                <div className="mt-3 grid grid-cols-2 gap-2">
                  {["On the way", "Arrived", "Working", "Done"].map((status, index) => (
                    <div
                      key={status}
                      className={`rounded-xl border px-3 py-2.5 text-center text-[10px] font-bold ${
                        index === 0 ? "border-[#ffd400] bg-[#ffd400] text-[#151515]" : "border-white/10 bg-white/[0.035] text-white/50"
                      }`}
                    >
                      {status}
                    </div>
                  ))}
                </div>
                <div className="mt-3 rounded-xl border border-white/10 bg-white/[0.035] p-3">
                  <p className="text-[9px] font-black uppercase tracking-[0.16em] text-white/30">Evidence</p>
                  <div className="mt-2 flex gap-2">
                    <div className="flex size-12 items-center justify-center rounded-lg bg-[#9db8ff]/15 text-[#9db8ff]">
                      <Camera className="size-4" aria-hidden="true" />
                    </div>
                    <div className="flex size-12 items-center justify-center rounded-lg bg-[#8ee8c4]/15 text-[#8ee8c4]">
                      <MessageSquare className="size-4" aria-hidden="true" />
                    </div>
                    <div className="flex size-12 items-center justify-center rounded-lg bg-white/5 text-white/30">
                      <span className="text-lg">+</span>
                    </div>
                  </div>
                </div>
              </div>
            </div>
          </Reveal>
        </div>
      </section>

      <section id="branches" className="bg-[#f7f6f2] py-24">
        <div className="mx-auto grid w-[min(1180px,calc(100%-32px))] gap-14 lg:grid-cols-[.9fr_1.1fr] lg:items-center">
          <Reveal>
            <p className="text-[11px] font-black uppercase tracking-[0.22em] text-[#8a6a00]">Branches</p>
            <h2 className="mt-4 max-w-xl text-4xl font-black leading-[1.03] tracking-[-0.05em] sm:text-5xl">
              One company. Every location in view.
            </h2>
            <p className="mt-5 max-w-xl text-lg leading-8 text-[#606060]">
              Give each branch its own jobs, people, and reporting. The owner still gets the full picture without
              mixing customer data between locations.
            </p>
            <div className="mt-8 flex flex-wrap gap-2">
              {["Branch-scoped work", "Role-based access", "Owner view", "Clean reporting"].map((item) => (
                <span key={item} className="rounded-full border border-black/10 bg-white px-3 py-1.5 text-xs font-bold text-[#5f5f5f]">
                  {item}
                </span>
              ))}
            </div>
          </Reveal>

          <Reveal delay={0.08}>
            <div className="relative rounded-[28px] border border-black/[0.07] bg-white p-5 shadow-[0_30px_80px_-40px_rgba(0,0,0,0.35)]">
              <div className="flex items-center justify-between">
                <div>
                  <p className="text-[10px] font-black uppercase tracking-[0.18em] text-[#8a6a00]">Branch overview</p>
                  <p className="mt-1 text-lg font-black tracking-tight">NNACT operations</p>
                </div>
                <div className="rounded-lg bg-[#151515] px-3 py-2 text-[10px] font-black text-[#ffd400]">All branches</div>
              </div>
              <div className="mt-5 grid gap-3">
                {[
                  { name: "Main Branch · Buea", jobs: "12 active", team: "6 people", tone: "bg-[#ffd400]" },
                  { name: "Bonaberi · Douala", jobs: "8 active", team: "4 people", tone: "bg-[#8ee8c4]" },
                  { name: "Limbe · Southwest", jobs: "5 active", team: "3 people", tone: "bg-[#9db8ff]" },
                ].map((branch) => (
                  <div key={branch.name} className="flex items-center gap-3 rounded-2xl border border-black/[0.07] bg-[#f7f6f2] p-4">
                    <div className={`size-3 rounded-full ${branch.tone}`} />
                    <div className="min-w-0 flex-1">
                      <p className="truncate text-sm font-black">{branch.name}</p>
                      <p className="mt-0.5 text-[11px] text-[#777]">
                        {branch.jobs} · {branch.team}
                      </p>
                    </div>
                    <ArrowRight className="size-4 text-[#aaa]" aria-hidden="true" />
                  </div>
                ))}
              </div>
              <div className="mt-4 grid grid-cols-3 gap-2">
                {[
                  { icon: Users, label: "Team", value: "13" },
                  { icon: ClipboardList, label: "Open jobs", value: "25" },
                  { icon: Gauge, label: "On time", value: "94%" },
                ].map((item) => {
                  const Icon = item.icon;
                  return (
                    <div key={item.label} className="rounded-xl border border-black/[0.07] p-3 text-center">
                      <Icon className="mx-auto size-4 text-[#8a6a00]" aria-hidden="true" />
                      <p className="mt-2 text-lg font-black">{item.value}</p>
                      <p className="text-[9px] font-bold uppercase tracking-[0.12em] text-[#999]">{item.label}</p>
                    </div>
                  );
                })}
              </div>
            </div>
          </Reveal>
        </div>
      </section>

      <PricingSection />

      <section className="bg-[#ffd400] py-20 text-[#151515]">
        <div className="mx-auto flex w-[min(1180px,calc(100%-32px))] flex-col items-start justify-between gap-8 lg:flex-row lg:items-center">
          <Reveal>
            <p className="text-[11px] font-black uppercase tracking-[0.22em]">Ready when you are</p>
            <h2 className="mt-3 max-w-2xl text-4xl font-black leading-[1.03] tracking-[-0.05em] sm:text-5xl">
              Start with your company. Add the rest as you grow.
            </h2>
            <p className="mt-4 max-w-xl text-lg leading-8 text-[#151515]/70">
              Create your account, set up the Main Branch, and bring your team into the same system.
            </p>
          </Reveal>
          <Reveal delay={0.08} className="flex flex-wrap gap-3">
            <Link
              href="/signup"
              className="inline-flex items-center gap-2 rounded-full bg-[#151515] px-6 py-3.5 text-sm font-black text-white no-underline transition hover:bg-black active:scale-[0.98]"
            >
              Create your company
              <ArrowRight className="size-4" aria-hidden="true" />
            </Link>
            <Link
              href="/login"
              className="inline-flex items-center gap-2 rounded-full border border-[#151515]/25 px-6 py-3.5 text-sm font-bold no-underline transition hover:bg-[#151515]/10"
            >
              Sign in
            </Link>
          </Reveal>
        </div>
      </section>

      <footer className="bg-[#0b0d12] py-14 text-white">
        <div className="mx-auto flex w-[min(1180px,calc(100%-32px))] flex-col justify-between gap-8 sm:flex-row sm:items-center">
          <div className="flex items-center gap-3">
            <Image
              src={SITE_CONFIG.productLogoPath}
              alt={NNACT_PRODUCT.name}
              width={34}
              height={34}
              className="size-8 rounded-lg object-contain"
            />
            <div>
              <p className="text-sm font-black">{NNACT_PRODUCT.name}</p>
              <p className="text-xs text-white/35">{NNACT_PRODUCT.subtitle}</p>
            </div>
          </div>
          <div className="flex flex-wrap items-center gap-x-6 gap-y-2 text-xs font-semibold text-white/45">
            <Link href="/welcome" className="text-white/45 no-underline transition hover:text-white">
              NNACT services
            </Link>
            <Link href="/login" className="text-white/45 no-underline transition hover:text-white">
              Sign in
            </Link>
            <Link href="/signup" className="text-white/45 no-underline transition hover:text-white">
              Create account
            </Link>
            <span>{NNACT_PRODUCT.name} · {new Date().getFullYear()}</span>
          </div>
        </div>
      </footer>
    </main>
  );
}
