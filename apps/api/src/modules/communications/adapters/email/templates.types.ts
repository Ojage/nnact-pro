import type { EmailCta } from "./layout.js";

export interface EmailRender {
  html: string;
  text: string;
}

export interface EnvDate {
  env?: NodeJS.ProcessEnv;
}

// ── Marketing campaign templates ──────────────────────────────────────────
export interface MarketingCampaignInput extends EnvDate {
  companyName: string;
  headline: string;
  body: string;
  cta: EmailCta;
  ctaCaption?: string;
  kicker?: string;
}
