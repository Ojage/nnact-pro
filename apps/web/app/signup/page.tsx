"use client";

import { useEffect, useRef, useState } from "react";
import Image from "next/image";
import Link from "next/link";
import { useRouter } from "next/navigation";
import {
  AlertCircle,
  ArrowLeft,
  ArrowRight,
  Building2,
  Check,
  CheckCircle2,
  Mail,
  Phone,
  ShieldCheck,
  Sparkles,
  Wrench,
} from "lucide-react";
import {
  NNACT_PRODUCT,
  cameroonCarrierLabel,
  isValidCameroonMobile,
  normalizePhone,
  validatePasswordStrength,
} from "@nnact/shared";
import { Alert, AlertDescription } from "@/components/ui/alert";
import { Button } from "@/components/ui/button";
import { FormSelect } from "@/components/ui/form-select";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { PasswordInput } from "@/components/ui/password-input";
import { Progress } from "@/components/ui/progress";
import { SITE_CONFIG } from "@/lib/site-metadata";
import { ApiError, addCompany, completeRegistration, resendRegistrationCode, startRegistration } from "@/lib/api";
import { useSessionUser } from "@/lib/use-session-user";
import type { RegistrationCompleteResult, RegistrationStatusDTO } from "@/lib/api";
import type { Step } from "./page.types";


const REGISTRATION_KEY_STORAGE = "nnact.registration-key";
const RESEND_COOLDOWN_SECONDS = 60;
const OTP_DIGITS = 6;

const tradeOptions = [
  "Air conditioning",
  "Refrigeration",
  "Electrical",
  "Solar and energy",
  "Generators",
  "Home appliances",
  "Commercial maintenance",
  "Automotive AC",
];

const teamSizeOptions = [
  { value: "1-5", label: "1–5 people" },
  { value: "6-20", label: "6–20 people" },
  { value: "21-50", label: "21–50 people" },
  { value: "51+", label: "51+ people" },
];

const wizardSteps = [
  { id: "account", label: "Your company" },
  { id: "verify", label: "Verify" },
] as const;

function createRegistrationKey(): string {
  const bytes = new Uint8Array(32);
  crypto.getRandomValues(bytes);
  return btoa(String.fromCharCode(...bytes))
    .replace(/\+/g, "-")
    .replace(/\//g, "_")
    .replace(/=+$/, "");
}

function errorMessage(error: unknown): string {
  if (error instanceof ApiError) {
    try {
      const body = JSON.parse(error.body) as { error?: string; code?: string };
      if (body.code === "SIGN_IN_REQUIRED") return "You already have an account with this phone or email. Sign in instead.";
      if (body.error) return body.error;
    } catch {
      if (error.status === 429) return "Too many attempts. Wait a minute and try again.";
    }
  }
  if (error instanceof Error) return error.message;
  return "Something went wrong. Please try again.";
}

export default function SignupPage() {
  const router = useRouter();
  const { user: signedIn } = useSessionUser();
  const [signInRequired, setSignInRequired] = useState(false);
  const [step, setStep] = useState<Step>("account");
  const [ownerName, setOwnerName] = useState("");
  const [phone, setPhone] = useState("");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [confirmPassword, setConfirmPassword] = useState("");
  const [businessName, setBusinessName] = useState("");
  const [city, setCity] = useState("");
  const [region, setRegion] = useState("");
  const [address, setAddress] = useState("");
  const [teamSize, setTeamSize] = useState("1-5");
  const [trades, setTrades] = useState<string[]>([]);
  const [registrationKey, setRegistrationKey] = useState("");
  const [status, setStatus] = useState<RegistrationStatusDTO | null>(null);
  const [completed, setCompleted] = useState<RegistrationCompleteResult | null>(null);
  const [code, setCode] = useState("");
  const [busy, setBusy] = useState(false);
  const [resending, setResending] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [resendIn, setResendIn] = useState(0);
  const [devCode, setDevCode] = useState<string | null>(null);
  const codeRef = useRef<HTMLInputElement>(null);

  const phoneValid = isValidCameroonMobile(phone);
  const stepIndex = step === "account" ? 0 : 1;
  const progress = step === "done" ? 100 : step === "verify" ? 70 : 25;

  useEffect(() => {
    const saved = window.sessionStorage.getItem(REGISTRATION_KEY_STORAGE);
    if (saved) setRegistrationKey(saved);
  }, []);

  useEffect(() => {
    if (resendIn <= 0) return;
    const timer = setTimeout(() => setResendIn((value) => Math.max(0, value - 1)), 1000);
    return () => clearTimeout(timer);
  }, [resendIn]);

  useEffect(() => {
    if (step !== "verify") return;
    const timer = setTimeout(() => codeRef.current?.focus(), 160);
    return () => clearTimeout(timer);
  }, [step]);

  function toggleTrade(trade: string) {
    setTrades((current) => (current.includes(trade) ? current.filter((item) => item !== trade) : [...current, trade]));
  }

  /** Checks the owner's details; returns false after showing the problem. */
  function accountValid(): boolean {

    if (ownerName.trim().length < 2) {
      setError("Enter your full name.");
      return false;
    }
    if (!phoneValid) {
      setError("Enter a valid MTN, Orange, or Camtel number.");
      return false;
    }
    if (email.trim() && !email.includes("@")) {
      setError("Enter a valid email address, or leave it blank.");
      return false;
    }
    const passwordError = validatePasswordStrength(password);
    if (passwordError) {
      setError(passwordError);
      return false;
    }
    if (password !== confirmPassword) {
      setError("The passwords do not match.");
      return false;
    }

    return true;
  }

  async function finishRegistration(key: string, verificationCode?: string) {
    const result = await completeRegistration(key, verificationCode);
    setCompleted(result);
    setStatus(null);
    setStep("done");
    window.sessionStorage.removeItem(REGISTRATION_KEY_STORAGE);
  }

  async function submitCompany(event: React.FormEvent) {
    event.preventDefault();
    setError(null);
    setSignInRequired(false);
    if (!signedIn && !accountValid()) return;

    if (businessName.trim().length < 2) {
      setError("Enter your company name.");
      return;
    }

    setBusy(true);
    try {
      const key = registrationKey || createRegistrationKey();
      if (!registrationKey) {
        setRegistrationKey(key);
        window.sessionStorage.setItem(REGISTRATION_KEY_STORAGE, key);
      }

      const businessInfo = {
        city: city.trim() || undefined,
        region: region.trim() || undefined,
        address: address.trim() || undefined,
        trades: trades.length ? trades : undefined,
        teamSize,
        timezone: Intl.DateTimeFormat().resolvedOptions().timeZone,
      };
      if (signedIn) {
        // One person, many companies: the new company joins the signed-in account.
        setCompleted(await addCompany({ registrationKey: key, businessName: businessName.trim(), locale: "en", businessInfo }));
        setStep("done");
        window.sessionStorage.removeItem(REGISTRATION_KEY_STORAGE);
        return;
      }

      const result = await startRegistration({
        registrationKey: key,
        businessName: businessName.trim(),
        ownerName: ownerName.trim(),
        phone: normalizePhone(phone),
        email: email.trim() || undefined,
        password,
        locale: "en",
        businessInfo,
      });

      setStatus(result);
      setDevCode(result.devCode ?? null);

      if (result.status === "completed" || result.channel === "none") {
        await finishRegistration(key);
        return;
      }

      if (result.delivery === "failed") {
        setError("Your company details are saved, but the verification code could not be sent. Try resending below.");
      }

      setStep("verify");
    } catch (err) {
      setSignInRequired(err instanceof ApiError && err.body.includes("SIGN_IN_REQUIRED"));
      setError(errorMessage(err));
    } finally {
      setBusy(false);
    }
  }

  async function submitCode(event: React.FormEvent) {
    event.preventDefault();
    setError(null);

    if (!registrationKey) {
      setError("Start again — we lost the registration key.");
      setStep("account");
      return;
    }
    if (code.length !== OTP_DIGITS) {
      setError("Enter the 6-digit code.");
      return;
    }

    setBusy(true);
    try {
      await finishRegistration(registrationKey, code);
    } catch (err) {
      setError(errorMessage(err));
      setCode("");
      codeRef.current?.focus();
    } finally {
      setBusy(false);
    }
  }

  async function resendCode() {
    if (!registrationKey || resendIn > 0) return;
    setError(null);
    setResending(true);
    try {
      const result = await resendRegistrationCode(registrationKey);
      setStatus(result);
      setDevCode(result.devCode ?? null);
      setResendIn(RESEND_COOLDOWN_SECONDS);

      if (result.status === "completed" || result.channel === "none") {
        await finishRegistration(registrationKey);
        return;
      }
      if (result.delivery === "failed") {
        setError("The code could not be sent. Wait a minute, then try again.");
      }
    } catch (err) {
      setError(errorMessage(err));
    } finally {
      setResending(false);
    }
  }

  function openWorkspace(path: string) {
    router.push(path);
    router.refresh();
  }

  return (
    <main className="min-h-screen bg-[#f7f6f2] text-[#151515]">
      <div className="grid min-h-screen lg:grid-cols-[.92fr_1.08fr]">
        <aside className="relative hidden overflow-hidden bg-[#080a0f] p-10 text-white lg:flex lg:flex-col">
          <div className="pointer-events-none absolute inset-0 bg-[radial-gradient(circle_at_20%_10%,rgba(255,212,0,0.2),transparent_30%),radial-gradient(circle_at_80%_78%,rgba(142,232,196,0.12),transparent_28%)]" />
          <Link href="/product" className="relative z-10 flex items-center gap-3 text-white no-underline">
            <Image
              src={SITE_CONFIG.productLogoPath}
              alt={NNACT_PRODUCT.name}
              width={42}
              height={42}
              priority
              className="size-10 rounded-xl object-contain"
            />
            <span className="text-base font-black tracking-[-0.03em]">{NNACT_PRODUCT.name}</span>
          </Link>

          <div className="relative z-10 my-auto max-w-md py-20">
            <p className="text-[11px] font-black uppercase tracking-[0.22em] text-[#ffd400]">Create your workspace</p>
            <h1 className="mt-5 text-4xl font-black leading-[1.02] tracking-[-0.055em] xl:text-5xl">
              A company, a Main Branch, and a clear place to start.
            </h1>
            <p className="mt-5 text-base leading-7 text-white/55">
              Set up your account once. Then invite the team, add your services, and run the first job from the same
              workspace.
            </p>

            <div className="mt-10 grid gap-3">
              {[
                { icon: ShieldCheck, title: "Your account", copy: "Name, phone, and a strong password." },
                { icon: Building2, title: "Your company", copy: "Business name and the Main Branch details." },
                { icon: Sparkles, title: "Your workspace", copy: "Guided setup for services, hours, team, and more." },
              ].map((item, index) => {
                const Icon = item.icon;
                return (
                  <div key={item.title} className="flex gap-3 rounded-2xl border border-white/10 bg-white/[0.04] p-4">
                    <div className="flex size-9 shrink-0 items-center justify-center rounded-xl bg-[#ffd400]/15 text-[#ffd400]">
                      <Icon className="size-4" aria-hidden="true" />
                    </div>
                    <div>
                      <p className="text-sm font-black">
                        {String(index + 1).padStart(2, "0")} · {item.title}
                      </p>
                      <p className="mt-1 text-xs leading-5 text-white/40">{item.copy}</p>
                    </div>
                  </div>
                );
              })}
            </div>
          </div>

          <div className="relative z-10 flex items-center gap-3 text-xs text-white/35">
            <Wrench className="size-4 text-[#ffd400]" aria-hidden="true" />
            Built for HVAC, refrigeration, electrical, solar, and maintenance teams.
          </div>
        </aside>

        <section className="flex min-h-screen items-start justify-center px-4 py-8 sm:px-8 lg:items-center lg:py-12">
          <div className="w-full max-w-[560px]">
            <div className="mb-6 flex items-center justify-between lg:hidden">
              <Link href="/product" className="flex items-center gap-2 text-[#151515] no-underline">
                <Image
                  src={SITE_CONFIG.productLogoPath}
                  alt={NNACT_PRODUCT.name}
                  width={32}
                  height={32}
                  priority
                  className="size-8 rounded-lg object-contain"
                />
                <span className="text-sm font-black">{NNACT_PRODUCT.name}</span>
              </Link>
              <Link href="/login" className="text-sm font-bold text-[#6b6b6b] no-underline hover:text-[#151515]">
                Sign in
              </Link>
            </div>

            <div className="mb-6">
              <div className="flex items-center justify-between text-[11px] font-black uppercase tracking-[0.14em] text-[#9a9a9a]">
                {wizardSteps.map((item, index) => (
                  <span
                    key={item.id}
                    className={
                      step === "done" || index < stepIndex || (index === stepIndex && step !== "verify")
                        ? "text-[#151515]"
                        : index === stepIndex
                          ? "text-[#8a6a00]"
                          : ""
                    }
                  >
                    {item.label}
                  </span>
                ))}
              </div>
              <Progress value={progress} className="mt-3 bg-black/10" />
            </div>

            <div className="rounded-[24px] border border-black/[0.07] bg-white p-5 shadow-[0_30px_80px_-46px_rgba(0,0,0,0.45)] sm:p-8">
              {step === "account" ? (
                <form onSubmit={submitCompany} className="grid gap-5" noValidate>
                  <StepHeading
                    eyebrow="Step 1 of 2"
                    title="Create your company"
                    copy="One form: you become the owner, and your company and its Main Branch are created together."
                  />

                  {signedIn ? (
                    <p className="rounded-xl bg-[#f7f6f2] p-3 text-sm text-[#555]">
                      Signed in as <strong>{signedIn.name}</strong>. The new company is added to your account, with you as its owner.
                    </p>
                  ) : (
                  <>
                  <div className="grid gap-2">
                    <Label htmlFor="signup-owner" className="text-xs text-[#6f6f6f]">
                      Full name
                    </Label>
                    <Input
                      id="signup-owner"
                      autoComplete="name"
                      value={ownerName}
                      onChange={(event) => setOwnerName(event.target.value)}
                      placeholder="e.g. Njie Emmanuel"
                      required
                      className="h-11"
                    />
                  </div>

                  <div className="grid gap-2">
                    <Label htmlFor="signup-phone" className="text-xs text-[#6f6f6f]">
                      Phone number
                    </Label>
                    <Input
                      id="signup-phone"
                      type="tel"
                      autoComplete="tel"
                      value={phone}
                      onChange={(event) => setPhone(event.target.value)}
                      placeholder="6XX XX XX XX"
                      required
                      className="h-11"
                    />
                    <p className="text-xs text-[#8a8a8a]">
                      {phone.trim()
                        ? phoneValid
                          ? `${cameroonCarrierLabel(phone)} · we will text your verification code`
                          : "Enter a valid MTN, Orange, or Camtel number."
                        : "We use this number for verification and sign-in."}
                    </p>
                  </div>

                  <div className="grid gap-2">
                    <Label htmlFor="signup-email" className="text-xs text-[#6f6f6f]">
                      Email <span className="font-normal text-[#aaa]">optional</span>
                    </Label>
                    <Input
                      id="signup-email"
                      type="email"
                      autoComplete="email"
                      value={email}
                      onChange={(event) => setEmail(event.target.value)}
                      placeholder="you@company.com"
                      className="h-11"
                    />
                  </div>

                  <div className="grid gap-4 sm:grid-cols-2">
                    <div className="grid gap-2">
                      <Label htmlFor="signup-password" className="text-xs text-[#6f6f6f]">
                        Password
                      </Label>
                      <PasswordInput
                        id="signup-password"
                        autoComplete="new-password"
                        value={password}
                        onChange={(event) => setPassword(event.target.value)}
                        placeholder="12+ characters, letter and number"
                        required
                        className="h-11"
                      />
                    </div>
                    <div className="grid gap-2">
                      <Label htmlFor="signup-confirm" className="text-xs text-[#6f6f6f]">
                        Confirm password
                      </Label>
                      <PasswordInput
                        id="signup-confirm"
                        autoComplete="new-password"
                        value={confirmPassword}
                        onChange={(event) => setConfirmPassword(event.target.value)}
                        placeholder="Repeat password"
                        required
                        className="h-11"
                      />
                    </div>
                  </div>

                  </>
                  )}

                  <div className="border-t border-black/[0.07] pt-5">
                    <p className="text-[11px] font-black uppercase tracking-[0.14em] text-[#8a6a00]">Your company · Votre entreprise</p>
                    <p className="mt-1 text-sm text-[#6f6f6f]">Your Main Branch is created with the company.</p>
                  </div>

                  <div className="grid gap-2">
                    <Label htmlFor="signup-business" className="text-xs text-[#6f6f6f]">
                      Company name
                    </Label>
                    <Input
                      id="signup-business"
                      autoComplete="organization"
                      value={businessName}
                      onChange={(event) => setBusinessName(event.target.value)}
                      placeholder="e.g. NNACT Technical Services"
                      required
                      className="h-11"
                    />
                  </div>

                  <div className="grid gap-4 sm:grid-cols-2">
                    <div className="grid gap-2">
                      <Label htmlFor="signup-city" className="text-xs text-[#6f6f6f]">
                        City
                      </Label>
                      <Input
                        id="signup-city"
                        autoComplete="address-level2"
                        value={city}
                        onChange={(event) => setCity(event.target.value)}
                        placeholder="Buea"
                        className="h-11"
                      />
                    </div>
                    <div className="grid gap-2">
                      <Label htmlFor="signup-region" className="text-xs text-[#6f6f6f]">
                        Region
                      </Label>
                      <Input
                        id="signup-region"
                        autoComplete="address-level1"
                        value={region}
                        onChange={(event) => setRegion(event.target.value)}
                        placeholder="Southwest"
                        className="h-11"
                      />
                    </div>
                  </div>

                  <div className="grid gap-2">
                    <Label htmlFor="signup-address" className="text-xs text-[#6f6f6f]">
                      Business address
                    </Label>
                    <Input
                      id="signup-address"
                      autoComplete="street-address"
                      value={address}
                      onChange={(event) => setAddress(event.target.value)}
                      placeholder="Street, landmark, or quarter"
                      className="h-11"
                    />
                  </div>

                  <div className="grid gap-2">
                    <Label htmlFor="signup-team" className="text-xs text-[#6f6f6f]">
                      Team size
                    </Label>
                    <FormSelect
                      id="signup-team"
                      value={teamSize}
                      onChange={setTeamSize}
                      options={teamSizeOptions}
                      native
                      className="mt-0 h-11"
                    />
                  </div>

                  <div className="grid gap-2">
                    <Label className="text-xs text-[#6f6f6f]">What do you service?</Label>
                    <div className="flex flex-wrap gap-2">
                      {tradeOptions.map((trade) => {
                        const active = trades.includes(trade);
                        return (
                          <button
                            key={trade}
                            type="button"
                            onClick={() => toggleTrade(trade)}
                            aria-pressed={active}
                            className={`inline-flex items-center gap-1.5 rounded-full border px-3 py-1.5 text-xs font-bold transition ${
                              active
                                ? "border-[#151515] bg-[#151515] text-white"
                                : "border-black/10 bg-white text-[#666] hover:border-black/25 hover:text-[#151515]"
                            }`}
                          >
                            {active ? <Check className="size-3" aria-hidden="true" /> : null}
                            {trade}
                          </button>
                        );
                      })}
                    </div>
                  </div>

                  {error ? (
                    <Alert variant="destructive">
                      <AlertCircle />
                      <AlertDescription>
                        {error}
                        {signInRequired ? (
                          <>
                            {" "}
                            <Link href="/login?next=/signup" className="font-semibold underline">
                              Sign in, then add your company
                            </Link>
                          </>
                        ) : null}
                      </AlertDescription>
                    </Alert>
                  ) : null}

                  <div className="flex items-center justify-between gap-4 pt-1">
                    <Link href="/login?next=/signup" className="text-xs font-semibold text-[#777] no-underline hover:text-[#151515]">
                      Already have an account? Sign in
                    </Link>
                    <Button type="submit" size="lg" loading={busy} className="min-w-44">
                      {busy ? "Creating…" : "Continue"}
                      {!busy ? <ArrowRight className="size-4" aria-hidden="true" /> : null}
                    </Button>
                  </div>
                </form>
              ) : null}

              {step === "verify" ? (
                <form onSubmit={submitCode} className="grid gap-5" noValidate>
                  <StepHeading
                    eyebrow="Step 2 of 2"
                    title="Verify your contact"
                    copy={`Enter the 6-digit code sent to ${status?.maskedTarget ?? "your phone"}.`}
                  />

                  <div className="flex items-center gap-3 rounded-2xl border border-black/[0.07] bg-[#f7f6f2] p-4">
                    <div className="flex size-10 shrink-0 items-center justify-center rounded-xl bg-white text-[#8a6a00]">
                      {status?.channel === "email" ? (
                        <Mail className="size-5" aria-hidden="true" />
                      ) : (
                        <Phone className="size-5" aria-hidden="true" />
                      )}
                    </div>
                    <div className="min-w-0">
                      <p className="text-sm font-black">{status?.channel === "email" ? "Check your email" : "Check your messages"}</p>
                      <p className="mt-0.5 truncate text-xs text-[#777]">{status?.maskedTarget ?? "Your contact"}</p>
                    </div>
                  </div>

                  <div className="grid gap-2">
                    <Label htmlFor="signup-code" className="text-xs text-[#6f6f6f]">
                      Verification code
                    </Label>
                    <Input
                      ref={codeRef}
                      id="signup-code"
                      type="text"
                      inputMode="numeric"
                      autoComplete="one-time-code"
                      maxLength={OTP_DIGITS}
                      value={code}
                      onChange={(event) => setCode(event.target.value.replace(/\D+/g, "").slice(0, OTP_DIGITS))}
                      placeholder="000000"
                      className="h-14 text-center text-2xl font-black tracking-[0.42em]"
                      required
                    />
                    {devCode ? (
                      <p className="rounded-lg border border-[#ffd400]/40 bg-[#ffd400]/10 px-3 py-2 text-xs font-semibold text-[#6f5700]">
                        Local development code: {devCode}
                      </p>
                    ) : null}
                  </div>

                  {error ? (
                    <Alert variant="destructive">
                      <AlertCircle />
                      <AlertDescription>{error}</AlertDescription>
                    </Alert>
                  ) : null}

                  <div className="flex flex-wrap items-center justify-between gap-3 pt-1">
                    <button
                      type="button"
                      onClick={() => void resendCode()}
                      disabled={resending || resendIn > 0}
                      className="text-xs font-semibold text-[#777] hover:text-[#151515] disabled:cursor-not-allowed disabled:text-[#b5b5b5]"
                    >
                      {resending ? "Sending…" : resendIn > 0 ? `Resend code in ${resendIn}s` : "Resend code"}
                    </button>
                    <Button type="submit" size="lg" loading={busy} disabled={code.length !== OTP_DIGITS} className="min-w-44">
                      {busy ? "Verifying…" : "Create company"}
                      {!busy ? <CheckCircle2 className="size-4" aria-hidden="true" /> : null}
                    </Button>
                  </div>
                </form>
              ) : null}

              {step === "done" && completed ? (
                <div className="grid gap-6">
                  <div>
                    <div className="flex size-12 items-center justify-center rounded-2xl bg-[#e8f7ef] text-[#137333]">
                      <CheckCircle2 className="size-6" aria-hidden="true" />
                    </div>
                    <p className="mt-5 text-[11px] font-black uppercase tracking-[0.18em] text-[#8a6a00]">Workspace ready</p>
                    <h1 className="mt-2 text-3xl font-black leading-[1.05] tracking-[-0.05em]">{completed.org.name}</h1>
                    <p className="mt-2 text-sm leading-6 text-[#666]">
                      Your Main Branch, <span className="font-semibold text-[#151515]">{completed.branch.name}</span>, is ready.
                      Next, finish the setup steps that matter to your business.
                    </p>
                  </div>

                  <div className="rounded-2xl border border-black/[0.07] bg-[#f7f6f2] p-4">
                    <div className="flex items-center justify-between">
                      <p className="text-xs font-black uppercase tracking-[0.14em] text-[#8a6a00]">Onboarding</p>
                      <p className="text-xs font-bold text-[#666]">
                        {completed.onboarding.completedCount} / {completed.onboarding.totalCount}
                      </p>
                    </div>
                    <Progress
                      value={(completed.onboarding.completedCount / Math.max(1, completed.onboarding.totalCount)) * 100}
                      className="mt-3 bg-black/10"
                    />
                    <div className="mt-4 grid gap-2">
                      {completed.onboarding.steps.slice(0, 4).map((item) => (
                        <div key={item.id} className="flex items-center gap-2 text-sm">
                          {item.status === "done" || item.status === "skipped" ? (
                            <CheckCircle2 className="size-4 shrink-0 text-[#137333]" aria-hidden="true" />
                          ) : (
                            <span className="size-4 shrink-0 rounded-full border-2 border-black/15" />
                          )}
                          <span className={item.status === "todo" ? "text-[#555]" : "text-[#888] line-through"}>{item.label.en}</span>
                        </div>
                      ))}
                    </div>
                  </div>

                  <div className="flex flex-wrap gap-3">
                    <Button size="lg" onClick={() => openWorkspace("/system")}>
                      Finish setup
                      <ArrowRight className="size-4" aria-hidden="true" />
                    </Button>
                    <Button size="lg" variant="outline" onClick={() => openWorkspace("/")}>
                      Go to Today
                    </Button>
                  </div>
                </div>
              ) : null}
            </div>

            <p className="mt-5 text-center text-xs leading-5 text-[#8a8a8a]">
              Already have an account?{" "}
              <Link href="/login" className="font-semibold text-[#151515] no-underline hover:underline">
                Sign in
              </Link>
              . Creating a company needs a connection to our server.
            </p>
          </div>
        </section>
      </div>
    </main>
  );
}

function StepHeading({ eyebrow, title, copy }: { eyebrow: string; title: string; copy: string }) {
  return (
    <div>
      <p className="text-[11px] font-black uppercase tracking-[0.18em] text-[#8a6a00]">{eyebrow}</p>
      <h1 className="mt-2 text-3xl font-black leading-[1.05] tracking-[-0.05em]">{title}</h1>
      <p className="mt-2 text-sm leading-6 text-[#666]">{copy}</p>
    </div>
  );
}
