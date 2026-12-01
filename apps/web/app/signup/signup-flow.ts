// Pure rules for the four-step company sign-up: step order, validation,
// the readable ID preview and the refresh-safe draft. No React here.
import { isPlausiblePhone, normalizePhone, validatePasswordStrength } from "@nnact/shared";
import type { FieldErrors, SignupCopy, SignupDraft, SignupStep } from "./signup-flow.types";

export const SIGNUP_STEPS: readonly SignupStep[] = ["account", "company", "branch", "review"];
export const DRAFT_STORAGE_KEY = "nnact.signup-draft";

export function isSignupStep(value: string | null): value is SignupStep {
  return value !== null && (SIGNUP_STEPS as readonly string[]).includes(value);
}

/** The steps a visitor goes through; signed-in people skip the account step. */
export function stepsFor(signedIn: boolean): SignupStep[] {
  return signedIn ? SIGNUP_STEPS.filter((step) => step !== "account") : [...SIGNUP_STEPS];
}

/** Readable ID preview, like the branch and project ids the server derives from names. */
export function slugPreview(name: string): string {
  const base = name
    .normalize("NFD")
    .replace(/[̀-ͯ]/g, "")
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "")
    .slice(0, 30)
    .replace(/-+$/, "");
  return base || "";
}

export function emptyDraft(): SignupDraft {
  return { ownerName: "", phone: "", email: "", businessName: "", branchName: "Main Branch", town: "", registrationKey: "", awaitingCode: false };
}

export function readDraft(raw: string | null): SignupDraft {
  const draft = emptyDraft();
  if (!raw) return draft;
  try {
    const value: unknown = JSON.parse(raw);
    if (!value || typeof value !== "object") return draft;
    const record = value as Record<string, unknown>;
    for (const key of ["ownerName", "phone", "email", "businessName", "branchName", "town", "registrationKey"] as const) {
      if (typeof record[key] === "string") draft[key] = record[key];
    }
    draft.awaitingCode = record.awaitingCode === true;
    return draft;
  } catch {
    return draft;
  }
}

export function validateStep(step: SignupStep, draft: SignupDraft, password: string, copy: SignupCopy, options: { skipPassword?: boolean } = {}): FieldErrors {
  const errors: FieldErrors = {};
  if (step === "account") {
    if (draft.ownerName.trim().length < 2) errors.ownerName = copy.errors.name;
    if (!isPlausiblePhone(normalizePhone(draft.phone))) errors.phone = copy.errors.phone;
    if (draft.email.trim() && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(draft.email.trim())) errors.email = copy.errors.email;
    if (!options.skipPassword && validatePasswordStrength(password)) errors.password = copy.errors.password;
  }
  if (step === "company" && draft.businessName.trim().length < 2) errors.businessName = copy.errors.company;
  if (step === "branch" && draft.branchName.trim().length < 1) errors.branchName = copy.errors.branch;
  return errors;
}

/**
 * The first step whose answers are missing; a refresh never lands past it.
 * The password is not kept across a refresh, so it does not count here: the
 * review step asks for it again.
 */
export function firstIncompleteStep(steps: SignupStep[], draft: SignupDraft, copy: SignupCopy): SignupStep {
  for (const step of steps) {
    if (step === "review") return step;
    if (Object.keys(validateStep(step, draft, "", copy, { skipPassword: true })).length) return step;
  }
  return steps[steps.length - 1]!;
}
