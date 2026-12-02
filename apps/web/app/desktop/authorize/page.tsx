"use client";

import { useEffect, useState } from "react";
import { Laptop, ShieldCheck, WifiOff } from "lucide-react";
import { BrandMark } from "@/components/brand-mark";
import { SigninLandscape } from "@/components/signin-landscape";
import { Button } from "@/components/ui/button";
import { ApiError, approveDesktopSignIn, currentUser } from "@/lib/api";
import type { AuthorizeStage, ParsedDesktopRequest, SignedInPerson } from "./page.types";

const PLATFORM_LABEL: Record<ParsedDesktopRequest["platform"], string> = {
  windows: "Windows",
  linux: "Linux",
  macos: "macOS",
};

/**
 * Reads and checks the desktop app's request from the address bar. The API
 * checks it again; this only keeps an obviously bad link from showing an
 * approval screen. The redirect must be this computer's loopback callback.
 */
function parseRequest(search: string): ParsedDesktopRequest | null {
  const params = new URLSearchParams(search);
  const codeChallenge = params.get("code_challenge") ?? "";
  const redirectUri = params.get("redirect_uri") ?? "";
  const state = params.get("state") ?? "";
  const deviceName = (params.get("device_name") ?? "").slice(0, 80);
  const platform = params.get("platform");
  if (params.get("code_challenge_method") !== "S256" || !/^[A-Za-z0-9_-]{43}$/.test(codeChallenge)) return null;
  if (!/^[A-Za-z0-9_-]{16,128}$/.test(state) || !deviceName) return null;
  if (platform !== "windows" && platform !== "linux" && platform !== "macos") return null;
  try {
    const url = new URL(redirectUri);
    if (url.protocol !== "http:" || url.hostname !== "127.0.0.1" || url.pathname !== "/callback" || url.search) return null;
  } catch {
    return null;
  }
  return { codeChallenge, codeChallengeMethod: "S256", redirectUri, state, deviceName, platform };
}

function backToApp(request: ParsedDesktopRequest, params: Record<string, string>): void {
  const url = new URL(request.redirectUri);
  for (const [key, value] of Object.entries(params)) url.searchParams.set(key, value);
  url.searchParams.set("state", request.state);
  window.location.assign(url.toString());
}

export default function DesktopAuthorizePage() {
  const [stage, setStage] = useState<AuthorizeStage>("checking");
  const [request, setRequest] = useState<ParsedDesktopRequest | null>(null);
  const [person, setPerson] = useState<SignedInPerson | null>(null);

  useEffect(() => {
    const parsed = parseRequest(window.location.search);
    if (!parsed) {
      setStage("invalid");
      return;
    }
    setRequest(parsed);
    void currentUser()
      .then((user) => {
        setPerson({ name: user.name, email: user.email ?? null });
        setStage("review");
      })
      .catch((error: unknown) => {
        if (error instanceof ApiError && error.status === 401) {
          // Sign in first, then come straight back to this approval.
          const next = `${window.location.pathname}${window.location.search}`;
          window.location.assign(`/login?next=${encodeURIComponent(next)}`);
          return;
        }
        setStage("failed");
      });
  }, []);

  async function approve() {
    if (!request) return;
    setStage("approving");
    try {
      const grant = await approveDesktopSignIn(request);
      setStage("approved");
      backToApp(request, { code: grant.code });
    } catch {
      setStage("failed");
    }
  }

  function decline() {
    if (!request) return;
    setStage("declined");
    backToApp(request, { error: "access_denied" });
  }

  return (
    <div className="signin-backdrop flex min-h-screen items-center justify-center p-4">
      <SigninLandscape />
      <main className="relative w-full max-w-md rounded-2xl border border-[#e7e4dc] bg-white p-7 shadow-[0_24px_70px_-40px_rgba(30,30,30,0.45)]">
        <BrandMark size="lg" showSubtitle={false} />

        {stage === "checking" ? <p className="mt-6 text-sm text-[#5f5f5f]">Checking your session…</p> : null}

        {stage === "invalid" ? (
          <>
            <h1 className="mt-6 text-xl font-semibold text-[#151515]">This sign-in link isn't valid</h1>
            <p className="mt-2 text-sm leading-6 text-[#5f5f5f]">
              Start again from the NNACT Pro desktop app: choose <strong>Sign in with your browser</strong> there.
            </p>
          </>
        ) : null}

        {request && person && (stage === "review" || stage === "approving") ? (
          <>
            <h1 className="mt-6 text-xl font-semibold text-[#151515]">Sign in to NNACT Pro Desktop?</h1>
            <p className="mt-2 text-sm leading-6 text-[#5f5f5f]">
              <span className="font-semibold text-[#151515]">{request.deviceName}</span> ({PLATFORM_LABEL[request.platform]}) wants to sign in as{" "}
              <span className="font-semibold text-[#151515]">{person.name}</span>
              {person.email ? ` (${person.email})` : ""}.
            </p>
            <ul className="mt-5 grid gap-3 text-sm text-[#3a3a3a]">
              <li className="flex gap-3">
                <Laptop className="mt-0.5 size-4 shrink-0 text-[#8a6a00]" aria-hidden="true" />
                Work with your company in the desktop app, with your usual role and branches.
              </li>
              <li className="flex gap-3">
                <WifiOff className="mt-0.5 size-4 shrink-0 text-[#8a6a00]" aria-hidden="true" />
                Keep a copy of your branch's data on this computer, so work continues offline and syncs later.
              </li>
              <li className="flex gap-3">
                <ShieldCheck className="mt-0.5 size-4 shrink-0 text-[#8a6a00]" aria-hidden="true" />
                Only approve if you just chose to sign in from the app on this computer.
              </li>
            </ul>
            <div className="mt-7 flex flex-col-reverse gap-2 sm:flex-row sm:justify-end">
              <Button type="button" variant="ghost" onClick={decline} disabled={stage === "approving"}>
                Cancel
              </Button>
              <Button type="button" onClick={() => void approve()} disabled={stage === "approving"}>
                {stage === "approving" ? "Signing in…" : "Sign in to the app"}
              </Button>
            </div>
          </>
        ) : null}

        {stage === "approved" ? (
          <>
            <h1 className="mt-6 text-xl font-semibold text-[#151515]">You're signed in</h1>
            <p className="mt-2 text-sm leading-6 text-[#5f5f5f]">Return to the NNACT Pro app to continue. You can close this tab.</p>
          </>
        ) : null}

        {stage === "declined" ? (
          <>
            <h1 className="mt-6 text-xl font-semibold text-[#151515]">Sign-in cancelled</h1>
            <p className="mt-2 text-sm leading-6 text-[#5f5f5f]">Nothing was shared with the app. You can close this tab.</p>
          </>
        ) : null}

        {stage === "failed" ? (
          <>
            <h1 className="mt-6 text-xl font-semibold text-[#151515]">We couldn't finish signing in</h1>
            <p className="mt-2 text-sm leading-6 text-[#5f5f5f]">
              Check your connection, then choose <strong>Sign in with your browser</strong> in the app again.
            </p>
          </>
        ) : null}
      </main>
    </div>
  );
}
