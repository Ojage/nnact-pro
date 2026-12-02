import type { NavRole } from "@/lib/nav";

/** A discoverable "thing you can do in NNACT" — a page, a list, or a common ability. */
export interface FeatureCommand {
  id: string;
  title: string;
  group: string;
  href: string;
  icon: string;
  description?: string;
  keywords: string[];
  /** Explicit role allow-list; when absent, the target route's role rules decide. */
  roles?: readonly NavRole[];
}
