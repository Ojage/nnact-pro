"use client";

import { useCallback, useEffect, useId, useMemo, useRef, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { X } from "lucide-react";
import { Button } from "@/components/ui/button";
import { maskPhone, normalizePhone } from "@nnact/shared";
import {
  ApiError,
  addCompany,
  completeRegistration,
  resendRegistrationCode,
  startRegistration,
  updateBranch,
} from "@/lib/api";
import type { RegistrationCompleteResult } from "@/lib/api";
import { useSessionUser } from "@/lib/use-session-user";
import { SIGNUP_COPY } from "./signup-copy";
import { StepArt } from "./step-art";
import {
  DRAFT_STORAGE_KEY,
  emptyDraft,
  firstIncompleteStep,
  isSignupStep,
  readDraft,
  slugPreview,
  stepsFor,
  validateStep,
} from "./signup-flow";
import type { FieldErrors, SignupDraft, SignupLocale, SignupStep } from "./signup-flow.types";
import type { FieldProps } from "./page.types";

const RESEND_SECONDS = 60;

function createRegistrationKey(): string {
  const bytes = new Uint8Array(32);
  crypto.getRandomValues(bytes);
  return btoa(String.fromCharCode(...bytes)).replace(/\+/g, "-").replace(/\//g, "_").replace(/=+$/, "");
}

function apiCode(error: unknown): { code?: string; message?: string; network: boolean } {
  if (error instanceof ApiError) {
    try {
      const body = JSON.parse(error.body) as { error?: string; code?: string };
      return { code: body.code, message: body.error, network: false };
    } catch {
      return { network: error.status === 0 };
    }
  }
  return { network: true };
}

/** An underline-only field: the large one carries the step's main answer. */
function Field({ id, label, labelledBy, value, onChange, onBlur, error, size = "small", type = "text", autoComplete, inputMode, placeholder, inputRef, trailing }: FieldProps) {
  const errorId = `${id}-error`;
  return (
    <div className={size === "large" ? "mt-12" : "mt-9"}>
      <label htmlFor={id} className={labelledBy || size === "large" ? "sr-only" : "block text-sm text-[var(--onboard-muted)]"}>
        {label}
      </label>
      <div className="relative max-w-[600px]">
        <input
          ref={inputRef}
          id={id}
          type={type}
          value={value}
          onChange={(event) => onChange(event.target.value)}
          onBlur={onBlur}
          autoComplete={autoComplete}
          inputMode={inputMode}
          placeholder={placeholder}
          aria-labelledby={labelledBy}
          aria-invalid={error ? true : undefined}
          aria-describedby={error ? errorId : undefined}
          className={[
            "w-full rounded-none border-0 border-b bg-transparent px-0 shadow-none text-[var(--onboard-text)] outline-none transition-colors",
            "placeholder:text-[var(--onboard-disabled-text)] focus:border-b-2 focus:border-[var(--onboard-line-focus)]",
            error ? "border-[var(--onboard-error)]" : "border-[var(--onboard-line)]",
            size === "large" ? "pb-2 text-[26px] font-light leading-tight sm:text-[32px]" : "pb-1.5 pt-1 text-lg",
            trailing ? "pr-20" : "",
          ].join(" ")}
        />
        {trailing ? <div className="absolute bottom-2 right-0">{trailing}</div> : null}
      </div>
      {error ? (
        <p id={errorId} className="mt-2 text-sm text-[var(--onboard-error)]">
          {error}
        </p>
      ) : null}
    </div>
  );
}

export default function SignupPage() {
  const router = useRouter();
  const { user: signedIn } = useSessionUser();
  const headingId = useId();
  const mainInput = useRef<HTMLInputElement>(null);
  const [locale, setLocale] = useState<SignupLocale>("en");
  const copy = SIGNUP_COPY[locale];
  const [draft, setDraft] = useState<SignupDraft>(emptyDraft);
  const [password, setPassword] = useState("");
  const [showPassword, setShowPassword] = useState(false);
  const [step, setStep] = useState<SignupStep>("account");
  const [ready, setReady] = useState(false);
  const [touched, setTouched] = useState(false);
  const [code, setCode] = useState("");
  const [status, setStatus] = useState<"idle" | "creating" | "error">("idle");
  const [message, setMessage] = useState<string | null>(null);
  const [needsSignIn, setNeedsSignIn] = useState(false);
  const [maskedTarget, setMaskedTarget] = useState("");
  const [devCode, setDevCode] = useState<string | null>(null);
  const [resendIn, setResendIn] = useState(0);
  const [done, setDone] = useState<RegistrationCompleteResult | null>(null);

  const steps = useMemo(() => stepsFor(Boolean(signedIn)), [signedIn]);
  const draftRef = useRef(draft);
  draftRef.current = draft;
  const position = Math.max(0, steps.indexOf(step));
  const errors: FieldErrors = useMemo(() => validateStep(step, draft, password, copy), [step, draft, password, copy]);
  const valid = Object.keys(errors).length === 0;
  // Errors appear quietly once a field was left, or after an attempt to go on.
  const [blurred, setBlurred] = useState<Set<string>>(() => new Set());
  const shown: FieldErrors = Object.fromEntries(
    Object.entries(errors).filter(([field]) => touched || blurred.has(field)),
  );
  const leave = (field: string) => () => setBlurred((current) => (current.has(field) ? current : new Set(current).add(field)));

  // Restore the draft (never the password) and the step from the URL.
  useEffect(() => {
    try {
      setDraft(readDraft(window.sessionStorage.getItem(DRAFT_STORAGE_KEY)));
    } catch {
      setDraft(emptyDraft());
    }
    if (navigator.language.toLowerCase().startsWith("fr")) setLocale("fr");
    setReady(true);
  }, []);

  useEffect(() => {
    if (!ready) return;
    try {
      window.sessionStorage.setItem(DRAFT_STORAGE_KEY, JSON.stringify(draft));
    } catch {
      /* private mode: the flow still works, it just won't survive a refresh */
    }
  }, [draft, ready]);

  const syncFromUrl = useCallback(() => {
    const requested = new URLSearchParams(window.location.search).get("step");
    const wanted: SignupStep = isSignupStep(requested) && steps.includes(requested) ? requested : steps[0]!;
    // Never land past the first unanswered step (for example after a refresh, which forgets the password).
    const limit = firstIncompleteStep(steps, draftRef.current, copy);
    const next = steps.indexOf(wanted) > steps.indexOf(limit) ? limit : wanted;
    setStep(next);
    setTouched(false);
    if (next !== requested) window.history.replaceState(null, "", `?step=${next}`);
  }, [steps, copy]);

  useEffect(() => {
    if (!ready) return;
    syncFromUrl();
    window.addEventListener("popstate", syncFromUrl);
    return () => window.removeEventListener("popstate", syncFromUrl);
    // Re-run only when readiness or the signed-in state changes, not on every keystroke.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [ready, steps]);

  useEffect(() => {
    if (!ready) return;
    const timer = setTimeout(() => mainInput.current?.focus(), 60);
    return () => clearTimeout(timer);
  }, [step, ready, draft.awaitingCode]);

  useEffect(() => {
    if (resendIn <= 0) return;
    const timer = setTimeout(() => setResendIn((value) => Math.max(0, value - 1)), 1000);
    return () => clearTimeout(timer);
  }, [resendIn]);

  function update<K extends keyof SignupDraft>(key: K, value: SignupDraft[K]) {
    setDraft((current) => ({ ...current, [key]: value }));
  }

  function go(next: SignupStep) {
    window.history.pushState(null, "", `?step=${next}`);
    setStep(next);
    setTouched(false);
    setBlurred(new Set());
    setMessage(null);
  }

  function onContinue(event: React.FormEvent) {
    event.preventDefault();
    setTouched(true);
    if (!valid) return;
    const next = steps[position + 1];
    if (next) go(next);
  }

  function onClose() {
    const entered = Boolean(draft.ownerName || draft.phone || draft.businessName || password);
    if (entered && !window.confirm(copy.confirmLeave)) return;
    router.push("/login");
  }

  async function finish(result: RegistrationCompleteResult) {
    // The Main Branch is created with the company; apply the name and town chosen here.
    const name = draft.branchName.trim();
    const town = draft.town.trim();
    if ((name && name !== result.branch.name) || town) {
      await updateBranch(result.branch.publicId, { ...(name && name !== result.branch.name ? { name } : {}), ...(town ? { city: town } : {}) }).catch(() => undefined);
    }
    try {
      window.sessionStorage.removeItem(DRAFT_STORAGE_KEY);
    } catch {
      /* nothing to clear */
    }
    setDone(result);
  }

  function fail(error: unknown) {
    const info = apiCode(error);
    setStatus("error");
    setNeedsSignIn(info.code === "SIGN_IN_REQUIRED");
    setMessage(info.code === "SIGN_IN_REQUIRED" ? copy.errors.accountExists : info.network ? copy.errors.network : (info.message ?? copy.errors.network));
  }

  async function onCreate(event: React.FormEvent) {
    event.preventDefault();
    if (status === "creating") return;
    setMessage(null);
    setNeedsSignIn(false);
    if (!signedIn && validateStep("account", draft, password, copy).password) {
      setStatus("error");
      setMessage(copy.review.passwordAgain);
      return;
    }
    setStatus("creating");
    const registrationKey = draft.registrationKey || createRegistrationKey();
    if (!draft.registrationKey) update("registrationKey", registrationKey);
    const businessInfo = {
      city: draft.town.trim() || undefined,
      timezone: Intl.DateTimeFormat().resolvedOptions().timeZone,
    };
    try {
      if (signedIn) {
        await finish(await addCompany({ registrationKey, businessName: draft.businessName.trim(), locale, businessInfo }));
        return;
      }
      if (draft.awaitingCode) {
        if (!/^\d{6}$/.test(code)) {
          setStatus("error");
          setMessage(copy.errors.code);
          return;
        }
        await finish(await completeRegistration(registrationKey, code));
        return;
      }
      const started = await startRegistration({
        registrationKey,
        businessName: draft.businessName.trim(),
        ownerName: draft.ownerName.trim(),
        phone: normalizePhone(draft.phone),
        email: draft.email.trim() || undefined,
        password,
        locale,
        businessInfo,
      });
      if (started.status === "completed" || started.channel === "none") {
        await finish(await completeRegistration(registrationKey));
        return;
      }
      setMaskedTarget(started.maskedTarget ?? maskPhone(normalizePhone(draft.phone)));
      setDevCode(started.devCode ?? null);
      setResendIn(RESEND_SECONDS);
      update("awaitingCode", true);
      setStatus("idle");
    } catch (error) {
      fail(error);
    }
  }

  async function onResend() {
    if (resendIn > 0 || !draft.registrationKey) return;
    try {
      const result = await resendRegistrationCode(draft.registrationKey);
      setDevCode(result.devCode ?? null);
      setResendIn(RESEND_SECONDS);
    } catch (error) {
      fail(error);
    }
  }

  const footerLink = (
    <p className="text-sm text-[var(--onboard-text)]">
      {copy.haveAccount}
      <br />
      <Link href="/login?next=/signup" className="text-[var(--onboard-link)] underline underline-offset-2 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--onboard-line-focus)]">
        {copy.signIn}
      </Link>
    </p>
  );

  const pill = (label: string, enabled: boolean, busy = false) => (
    <Button type="submit" size="lg" disabled={!enabled} loading={busy} className="w-full sm:w-auto sm:min-w-44">
      {label}
    </Button>
  );

  const footer = (primary: React.ReactNode) => (
    <div className="mt-14 flex max-w-[696px] flex-col gap-6 sm:flex-row sm:items-center sm:justify-between">
      <div className="hidden sm:block">{footerLink}</div>
      <div className="flex flex-col-reverse items-stretch gap-3 sm:flex-row sm:items-center sm:gap-6">
        {position > 0 && !done ? (
          <Button type="button" variant="ghost" size="lg" onClick={() => window.history.back()}>
            {copy.back}
          </Button>
        ) : null}
        {primary}
      </div>
      <div className="sm:hidden">{footerLink}</div>
    </div>
  );

  const heading = (text: string) => (
    <h1 id={headingId} className="max-w-[600px] text-[26px] font-normal leading-[1.3] tracking-[-0.01em] text-[var(--onboard-text)] sm:text-[34px]">
      {text}
    </h1>
  );

  const summaryRow = (label: string, value: string, target: SignupStep) => (
    <div className="flex items-start justify-between gap-6 border-b border-[var(--onboard-line)] py-5">
      <div className="min-w-0">
        <p className="text-sm text-[var(--onboard-muted)]">{label}</p>
        <p className="mt-1 break-words text-lg text-[var(--onboard-text)]">{value}</p>
      </div>
      <button type="button" onClick={() => go(target)} className="shrink-0 text-sm text-[var(--onboard-link)] underline underline-offset-2 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--onboard-line-focus)]">
        {copy.review.edit}
      </button>
    </div>
  );

  return (
    <main lang={locale} className="min-h-[100dvh] bg-[var(--onboard-bg)] text-[var(--onboard-text)]">
      <StepArt scene={done ? "done" : step} />
      <header className="flex items-start gap-3 px-4 pt-6 sm:gap-5 sm:px-[84px] sm:pt-[70px]">
        <button
          type="button"
          onClick={onClose}
          aria-label={copy.close}
          className="mt-0.5 grid size-9 shrink-0 place-items-center rounded-full text-[var(--onboard-muted)] hover:bg-[var(--onboard-disabled-bg)] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--onboard-line-focus)]"
        >
          <X className="size-6" aria-hidden="true" />
        </button>
        <div className="min-w-0 flex-1">
          <p className="text-[22px] leading-9 text-[var(--onboard-text)]">{copy.title}</p>
          <p className="flex items-center gap-2 text-xs text-[var(--onboard-muted)]">
            {!done ? <span>{copy.stepOf(position + 1, steps.length)}</span> : null}
            {!done ? <span aria-hidden="true">·</span> : null}
            <button
              type="button"
              lang={locale === "en" ? "fr" : "en"}
              onClick={() => setLocale(locale === "en" ? "fr" : "en")}
              className="rounded text-[var(--onboard-link)] underline-offset-2 hover:underline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--onboard-line-focus)]"
            >
              {copy.language}
            </button>
          </p>
        </div>

      </header>

      <div className="onboard-column mx-auto w-full max-w-[720px] px-4 pb-16 pt-14 sm:ml-[132px] sm:mr-6 sm:px-0 sm:pt-[110px]">
        {!ready ? null : done ? (
          <section aria-labelledby={headingId}>
            {heading(copy.done.heading)}
            <p className="mt-6 max-w-[560px] text-lg text-[var(--onboard-muted)]">{copy.done.body}</p>
            <div className="mt-14">
              <Button
                type="button"
                size="lg"
                className="w-full sm:w-auto sm:min-w-44"
                onClick={() => {
                  router.push("/");
                  router.refresh();
                }}
              >
                {copy.done.open}
              </Button>
            </div>
          </section>
        ) : step === "account" ? (
          <form onSubmit={onContinue} noValidate aria-labelledby={headingId}>
            {heading(copy.account.heading)}
            <Field id="signup-name" onBlur={leave("ownerName")} label={copy.account.name} placeholder={copy.account.name} size="large" value={draft.ownerName} onChange={(value) => update("ownerName", value)} autoComplete="name" error={shown.ownerName} inputRef={mainInput} />
            <Field id="signup-phone" onBlur={leave("phone")} label={copy.account.phone} type="tel" inputMode="tel" value={draft.phone} onChange={(value) => update("phone", value)} autoComplete="tel" error={shown.phone} />
            <Field id="signup-email" onBlur={leave("email")} label={copy.account.email} type="email" inputMode="email" value={draft.email} onChange={(value) => update("email", value)} autoComplete="email" error={shown.email} />
            <Field
              id="signup-password" onBlur={leave("password")}
              label={copy.account.password}
              type={showPassword ? "text" : "password"}
              value={password}
              onChange={setPassword}
              autoComplete="new-password"
              error={shown.password}
              trailing={
                <button type="button" onClick={() => setShowPassword((value) => !value)} className="text-sm text-[var(--onboard-link)] focus-visible:outline-2 focus-visible:outline-[var(--onboard-line-focus)]">
                  {showPassword ? copy.account.hide : copy.account.show}
                </button>
              }
            />
            <p className="mt-3 text-sm text-[var(--onboard-muted)]">{copy.account.emailHint}</p>
            {footer(pill(copy.continue, valid))}
          </form>
        ) : step === "company" ? (
          <form onSubmit={onContinue} noValidate aria-labelledby={headingId}>
            {heading(copy.company.heading)}
            <Field id="signup-company" onBlur={leave("businessName")} label={copy.company.heading} labelledBy={headingId} placeholder={copy.company.placeholder} size="large" value={draft.businessName} onChange={(value) => update("businessName", value)} autoComplete="organization" error={shown.businessName} inputRef={mainInput} />
            <p className="mt-9">
              <span className="sr-only">{copy.company.idLabel}: </span>
              <span className="inline-block rounded-full border border-[var(--onboard-line)] px-3 py-1 text-xs text-[var(--onboard-muted)]">
                {slugPreview(draft.businessName) || "your-company"}
              </span>
            </p>
            {footer(pill(copy.continue, valid))}
          </form>
        ) : step === "branch" ? (
          <form onSubmit={onContinue} noValidate aria-labelledby={headingId}>
            {heading(copy.branch.heading)}
            <p className="mt-4 text-base text-[var(--onboard-muted)]">{copy.branch.intro}</p>
            <Field id="signup-branch" onBlur={leave("branchName")} label={copy.branch.name} size="large" value={draft.branchName} onChange={(value) => update("branchName", value)} error={shown.branchName} inputRef={mainInput} />
            <p className="mt-4">
              <span className="inline-block rounded-full border border-[var(--onboard-line)] px-3 py-1 text-xs text-[var(--onboard-muted)]">
                {slugPreview(draft.branchName) || "main-branch"}
              </span>
            </p>
            <Field id="signup-town" label={copy.branch.town} value={draft.town} onChange={(value) => update("town", value)} autoComplete="address-level2" />
            {footer(pill(copy.continue, valid))}
          </form>
        ) : (
          <form onSubmit={onCreate} noValidate aria-labelledby={headingId}>
            {heading(draft.awaitingCode ? copy.review.codeHeading(maskedTarget || maskPhone(normalizePhone(draft.phone))) : copy.review.heading)}
            {draft.awaitingCode ? (
              <>
                <Field
                  id="signup-code"
                  label={copy.review.code}
                  labelledBy={headingId}
                  size="large"
                  inputMode="numeric"
                  autoComplete="one-time-code"
                  placeholder="000000"
                  value={code}
                  onChange={(value) => setCode(value.replace(/\D/g, "").slice(0, 6))}
                  inputRef={mainInput}
                />
                {devCode ? <p className="mt-3 text-xs text-[var(--onboard-muted)]">Development code: {devCode}</p> : null}
                <button type="button" onClick={() => void onResend()} disabled={resendIn > 0} className="mt-6 text-sm text-[var(--onboard-link)] underline underline-offset-2 disabled:text-[var(--onboard-muted)] disabled:no-underline">
                  {resendIn > 0 ? copy.review.resendIn(resendIn) : copy.review.resend}
                </button>
              </>
            ) : (
              <div className="mt-10 max-w-[600px]">
                {signedIn ? (
                  <p className="border-b border-[var(--onboard-line)] pb-5 text-base text-[var(--onboard-muted)]">{copy.review.signedInAs(signedIn.name)}</p>
                ) : (
                  summaryRow(copy.review.owner, [draft.ownerName.trim(), draft.phone.trim(), draft.email.trim()].filter(Boolean).join(" · "), "account")
                )}
                {summaryRow(copy.review.company, draft.businessName.trim(), "company")}
                {summaryRow(copy.review.branch, [draft.branchName.trim(), draft.town.trim()].filter(Boolean).join(" · "), "branch")}
                {!signedIn && !password ? (
                  <Field id="signup-password-again" label={copy.account.password} type="password" value={password} onChange={setPassword} autoComplete="new-password" inputRef={mainInput} />
                ) : null}
              </div>
            )}
            <div role="status" aria-live="polite" className="mt-6 min-h-6 text-sm">
              {status === "creating" ? <span className="text-[var(--onboard-muted)]">{copy.review.creating}</span> : null}
              {status === "error" && message ? (
                <span className="text-[var(--onboard-error)]">
                  {message}{" "}
                  {needsSignIn ? (
                    <Link href="/login?next=/signup" className="text-[var(--onboard-link)] underline underline-offset-2">
                      {copy.signIn}
                    </Link>
                  ) : null}
                </span>
              ) : null}
            </div>
            {footer(
              pill(
                status === "creating" ? copy.review.creating : status === "error" && !draft.awaitingCode ? copy.review.retry : draft.awaitingCode ? copy.review.verify : copy.review.create,
                draft.awaitingCode ? code.length === 6 : true,
                status === "creating",
              ),
            )}
          </form>
        )}
      </div>
    </main>
  );
}
