import { NNACT_COMPANY } from "@nnact/shared";
import type { CompareGroup, FaqItem, PlanId, PricingPlan, RoiInputs } from "./pricing-data.types";

/**
 * NNACT Pro pricing. Free is hosted with clear limits (3 people, 1 branch,
 * 40 jobs a month, 1 GB). Paid plans are one flat price per company, never
 * per user, technician, job, invoice or branch. Plans differ by limits,
 * premium packs and support.
 * Annual billing is two months free.
 */
export const XAF_PER_USD = 600;

export const SALES_HREF = `mailto:${NNACT_COMPANY.contact.email}?subject=${encodeURIComponent("NNACT Pro Enterprise")}`;

export const PLAN_ORDER: PlanId[] = ["community", "pro", "business", "enterprise"];

export const PLANS: PricingPlan[] = [
  {
    id: "community",
    tag: "Free",
    tagClass: "bg-[#f3eedf] text-[#151515] -rotate-3",
    audience: "To try it with a small team",
    monthlyXaf: { monthly: 0, annual: 0 },
    priceNote: { monthly: "Hosted by NNACT · no card needed", annual: "Hosted by NNACT · no card needed" },
    cta: { label: "Start free", href: "/signup" },
    listTitle: "Start with the essentials",
    highlights: ["Up to 3 people and 1 branch", "40 jobs a month", "Field app, desktop app, offline sync", "1 GB for photos and documents"],
  },
  {
    id: "pro",
    tag: "Pro",
    tagClass: "bg-[#ffd400] text-[#151515] rotate-2",
    audience: "For one shop or a growing team",
    monthlyXaf: { monthly: 15000, annual: 12500 },
    priceNote: { monthly: "per company / month", annual: "per company / month, billed yearly" },
    cta: { label: "Start with Pro", href: "/signup?plan=pro" },
    featured: true,
    listTitle: "Everything in Free, plus",
    highlights: ["Hosted by NNACT, updated for you", "Daily encrypted backups", "No sponsor placement", "Email support within 2 business days"],
  },
  {
    id: "business",
    tag: "Business",
    tagClass: "bg-[#f9b44c] text-[#151515] -rotate-2",
    audience: "For companies with several branches",
    monthlyXaf: { monthly: 45000, annual: 37500 },
    priceNote: { monthly: "per company / month", annual: "per company / month, billed yearly" },
    cta: { label: "Start with Business", href: "/signup?plan=business" },
    listTitle: "Everything in Pro, plus",
    highlights: ["AI agents for intake, quotes and dispatch", "Growth: prospects and campaigns", "WhatsApp and SMS connections", "Same-day priority support"],
  },
  {
    id: "enterprise",
    tag: "Enterprise",
    tagClass: "bg-[#151515] text-white rotate-3",
    audience: "Your servers, our backing",
    monthlyXaf: null,
    priceNote: { monthly: "Tailored to your organization", annual: "Tailored to your organization" },
    cta: { label: "Talk to us", href: SALES_HREF },
    listTitle: "Business on your servers, plus",
    highlights: ["Licensed for your own servers", "Installation and training on site", "Service-level agreement", "Custom terms"],
  },
];

export const COMPARE: CompareGroup[] = [
  {
    title: "Run the work",
    rows: [
      { label: "People (office and technicians)", values: { community: "Up to 3", pro: "Unlimited", business: "Unlimited", enterprise: "Unlimited" } },
      { label: "Branches", values: { community: "1", pro: "Unlimited", business: "Unlimited", enterprise: "Unlimited" } },
      { label: "Jobs", hint: "Estimates and invoices follow your jobs.", values: { community: "40 a month", pro: "Unlimited", business: "Unlimited", enterprise: "Unlimited" } },
      { label: "Dispatch board and schedule", values: { community: true, pro: true, business: true, enterprise: true } },
      { label: "Customer portal and online booking", values: { community: true, pro: true, business: true, enterprise: true } },
      { label: "Price book, service plans and reports", values: { community: true, pro: true, business: true, enterprise: true } },
      { label: "Repair Brain field knowledge", values: { community: true, pro: true, business: true, enterprise: true } },
    ],
  },
  {
    title: "Offline and apps",
    rows: [
      { label: "Technician app (Android)", values: { community: true, pro: true, business: true, enterprise: true } },
      { label: "Desktop app (Windows and Linux)", values: { community: true, pro: true, business: true, enterprise: true } },
      { label: "Work offline, sync when back", hint: "Jobs, notes and cash keep working through power and internet cuts.", values: { community: true, pro: true, business: true, enterprise: true } },
      { label: "Live updates across screens", values: { community: true, pro: true, business: true, enterprise: true } },
    ],
  },
  {
    title: "Hosting and your data",
    rows: [
      { label: "Who runs the servers", values: { community: "NNACT", pro: "NNACT", business: "NNACT", enterprise: "You, with us" } },
      { label: "Backups", values: { community: "Daily", pro: "Daily, encrypted", business: "Hourly, encrypted", enterprise: "Your policy" } },
      { label: "File storage (photos, documents)", values: { community: "1 GB", pro: "25 GB", business: "100 GB", enterprise: "Your disk" } },
      { label: "Export everything, any time", values: { community: true, pro: true, business: true, enterprise: true } },
      { label: "No sponsor placement", values: { community: false, pro: true, business: true, enterprise: true } },
    ],
  },
  {
    title: "Premium packs",
    rows: [
      { label: "AI agents: intake, quoting, dispatch", hint: "Fair use included. Agents always ask before acting on money.", values: { community: false, pro: false, business: true, enterprise: true } },
      { label: "Growth: prospects, campaigns, inbox", values: { community: false, pro: false, business: true, enterprise: true } },
      { label: "WhatsApp and SMS connections", hint: "Messages are billed at the provider's cost.", values: { community: false, pro: false, business: true, enterprise: true } },
    ],
  },
  {
    title: "Support",
    rows: [
      { label: "Help centre and community", values: { community: true, pro: true, business: true, enterprise: true } },
      { label: "Email support", values: { community: false, pro: "2 business days", business: "Same business day", enterprise: "Per agreement" } },
      { label: "Guided setup and data import", values: { community: false, pro: false, business: true, enterprise: true } },
      { label: "On-site installation and training", values: { community: false, pro: false, business: false, enterprise: true } },
      { label: "Service-level agreement", values: { community: false, pro: false, business: false, enterprise: true } },
    ],
  },
];

export const FAQ: FaqItem[] = [
  {
    question: "What does the free plan include, and what are its limits?",
    answer:
      "Free is hosted by NNACT and has everything a small team needs to run real jobs: the console, the technician app, the desktop app and offline sync. It allows up to 3 people, 1 branch, 40 jobs a month and 1 GB of photos and documents, and it shows one clearly labelled sponsor slot. When you outgrow it, move to Pro; nothing is lost.",
  },
  {
    question: "Do paid plans charge per technician or per branch?",
    answer: "No. Pro and Business are one price for the whole company, with unlimited people, technicians, branches and jobs.",
  },
  {
    question: "What happens when I reach a free plan limit?",
    answer: "Nothing is deleted or locked. You can still see and finish existing work; new jobs wait until the next month or until you upgrade. We tell you before you reach a limit.",
  },
  {
    question: "Can I run NNACT Pro on my own servers?",
    answer:
      "Yes, with Enterprise. We license NNACT Pro for your servers, install it, train your team and support it under an agreement. Free, Pro and Business are hosted by NNACT.",
  },
  {
    question: "What happens when the internet or power goes down?",
    answer:
      "Keep working. The desktop and technician apps keep a copy of your branch's data, so you can take calls, book jobs and record work offline. Everything syncs when the connection returns. Payments by mobile money or card are only marked paid once the provider confirms them.",
  },
  {
    question: "Can I take my data with me?",
    answer: "Yes. Your data is yours. Export everything at any time, in open formats, and move to Enterprise on your own servers without losing records.",
  },
  {
    question: "Can I change or cancel my plan?",
    answer: "Yes, at any time. If you stop paying, your company falls back to the free plan's features. No data is deleted or held back.",
  },
  {
    question: "Why is yearly billing cheaper?",
    answer: "A year up front gives you two months free, and it helps us plan servers and support for you.",
  },
  {
    question: "Is there a discount for training centres or NGOs?",
    answer: `Yes. Technical schools, training centres and non-profits get a reduced rate. Write to ${NNACT_COMPANY.contact.email}.`,
  },
];

/** "15 000 XAF", grouped as francophone Central Africa writes it, with a full-width space this font shows clearly. */
export function formatXaf(amount: number): string {
  return `${new Intl.NumberFormat("fr-FR").format(amount).replace(/\u202f/g, "\u00a0")} XAF`;
}

export function approxUsd(amountXaf: number): string {
  return `≈ $${Math.round(amountXaf / XAF_PER_USD)}`;
}

/**
 * The ROI calculator's model, kept deliberately conservative and shown on the
 * page: 2% of jobs that used to slip (lost calls, forgotten follow-ups,
 * unbilled visits) are recovered, and a third of office paperwork time is
 * saved at 1 250 XAF an hour (a 200 000 XAF monthly salary).
 */
export const ROI_ASSUMPTIONS = {
  recoveredJobShare: 0.02,
  paperworkSavedShare: 1 / 3,
  officeHourXaf: 1250,
  workDaysMonth: 22,
  weeksPerMonth: 52 / 12,
} as const;

export function roiFor(input: RoiInputs): { recoveredXaf: number; timeXaf: number; hoursSaved: number; totalXaf: number } {
  const a = ROI_ASSUMPTIONS;
  const jobsMonth = input.technicians * input.jobsPerTechnicianWeek * a.weeksPerMonth;
  const recoveredXaf = Math.round(jobsMonth * a.recoveredJobShare * input.averageJobXaf);
  const hoursSaved = Math.round(input.paperworkHoursDay * a.paperworkSavedShare * a.workDaysMonth);
  const timeXaf = hoursSaved * a.officeHourXaf;
  return { recoveredXaf, timeXaf, hoursSaved, totalXaf: recoveredXaf + timeXaf };
}
