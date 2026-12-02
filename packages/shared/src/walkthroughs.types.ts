import type { ADVANCE_TAG, WALKTHROUGH_PERMISSIONS, WALKTHROUGH_PLACEMENTS, WALKTHROUGH_PROGRESS_STATES, WALKTHROUGH_ROLES, WALKTHROUGH_STEP_KINDS } from "./walkthroughs.js";

export type WalkthroughRole = (typeof WALKTHROUGH_ROLES)[number];

export type WalkthroughPermission = (typeof WALKTHROUGH_PERMISSIONS)[number];

export type WalkthroughProgressState = (typeof WALKTHROUGH_PROGRESS_STATES)[number];

/** One tour's persisted progress for one user, keyed by tour id. */
export interface WalkthroughProgressRecord {
  state: WalkthroughProgressState;
  /** 0-based step the user was on when they paused/left. */
  step: number;
  /** Definition `version` this progress refers to. */
  version: number;
  /** Times the user has started this tour (fresh starts, not resumes). */
  starts: number;
  /** Times the user completed it. */
  completions: number;
  startedAt?: string;
  finishedAt?: string;
  updatedAt: string;
}

export type WalkthroughProgressMap = Record<string, WalkthroughProgressRecord>;

export type WalkthroughStepKind = (typeof WALKTHROUGH_STEP_KINDS)[number];

export type WalkthroughPlacement = (typeof WALKTHROUGH_PLACEMENTS)[number];

export type AdvanceTag = (typeof ADVANCE_TAG)[keyof typeof ADVANCE_TAG];

export interface WalkthroughAdvanceCondition {
  /** DOM event to listen for on a matching target. */
  event?: "click" | "change" | "input";
  /** [data-tour="..."] id the event must land on. */
  target?: string;
  /** Raw CSS selector; takes precedence over `target` when both given. */
  selector?: string;
  /** Completion tag fired by the page (see ADVANCE_TAG). */
  tag?: string;
}

export interface WalkthroughStep {
  kind: WalkthroughStepKind;
  title: string;
  body: string;
  /** [data-tour="..."] id to spotlight / observe. */
  target?: string;
  /** Route to be on for this step (cross-page). Engine navigates on Next. */
  route?: string;
  /** What fulfils an `action` step. When absent the step behaves like a
   *  spotlight (user clicks Next). */
  advanceOn?: WalkthroughAdvanceCondition[];
  /** Action/tip details. */
  required?: boolean;
  /** Auto-advance as soon as the condition is fulfilled (default true for action). */
  autoAdvance?: boolean;
  /** Preferred coachmark placement; defaults to `auto`. */
  placement?: WalkthroughPlacement;
  /** `tip` steps: auto-dismiss after this many ms (default 6000). */
  dismissAfterMs?: number;
}

export interface WalkthroughPrerequisite {
  /** Stable id resolved by the engine (e.g. "has-any-customer"). */
  id: string;
  /** Short human explanation shown in the Learn NNACT center. */
  help: string;
}

export interface Walkthrough {
  /** Kebab-case stable id — the progress map key. */
  id: string;
  /** Definition version. Bump to reset stale progress and re-engage users. */
  version: number;
  title: string;
  /** One-line pitch shown in the Learn NNACT center. */
  summary: string;
  /** e.g. "2 min". */
  duration: string;
  /** Roles allowed to run this tour. */
  roles: WalkthroughRole[];
  /** Derived capabilities the user must hold, in addition to roles. */
  permissions: WalkthroughPermission[];
  /** Route where the tour is anchored (used by contextual recall + welcome). */
  primaryRoute: string;
  /** Pathname prefixes this tour is about; drives the contextual "Learn" entry. */
  relatesTo: string[];
  /** Optional eligibility gate. If unmet, the tour hides from the catalog. */
  prerequisite?: WalkthroughPrerequisite;
  /** Whether a technician field-flow tour (drives the mobile badge). */
  field?: boolean;
  steps: WalkthroughStep[];
}
