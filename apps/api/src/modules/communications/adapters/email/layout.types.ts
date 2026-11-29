export interface EmailCta {
  label: string;
  href: string;
}

export interface EmailShellOptions {
  /** Document <title> / preheader seed. Not the sent subject line. */
  subject: string;
  /** Hidden preview text shown after the subject in the inbox list. */
  preheader: string;
  /** Small kicker above the headline, e.g. "INVOICE" or "SPECIAL OFFER". */
  kicker?: string;
  /** Big heading shown at the top of the body card. */
  headline: string;
  /** Escaped body HTML (paragraphs, buttons). */
  bodyHtml: string;
  /** Primary call-to-action button. */
  cta?: EmailCta;
  /** Optional smaller text line under the CTA. */
  ctaCaption?: string;
  /** Renders the watermarked NNACT Pro Tech hero image under the header. */
  hero?: boolean;
  /** Alternate body background tint for marketing layouts. */
  variant?: "standard" | "marketing";
  /** Organization display name shown in the footer. */
  companyName?: string;
  /** Extra footer line, e.g. a street address or phone. */
  footerLine?: string;
  env?: NodeJS.ProcessEnv;
}
