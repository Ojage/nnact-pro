export interface HomeAction {
  href: string;
  label: string;
  /** lucide icon name, resolved by the component. */
  icon: HomeIconName;
}

export type HomeIconName =
  | "plus"
  | "dispatch"
  | "drafts"
  | "quotes"
  | "invoice"
  | "agents"
  | "schedule"
  | "closeout"
  | "customers"
  | "estimates"
  | "diagnostics"
  | "jobs"
  | "finance"
  | "pricebook"
  | "brain"
  | "reports"
  | "growth"
  | "settings";
