// Shared navigation and auth helpers used by Sidebar, MobileNav, and CommandPalette.
// NNACT Pro is an open-source field-service operations platform with appliance-service workflows.
export interface NavLink {
  href: string;
  label: string;
  icon: string;
  /** [data-tour] id for the guided-walkthrough engine (see shared walkthroughs). */
  tour?: string;
}

export interface NavSection {
  label: string;
  home: string;
  links: NavLink[];
}

/** Staff roles in NNACT Pro. Owner sees everything; the matrix below narrows the rest. */
export type NavRole = "owner" | "dispatcher" | "secretary" | "technician";
