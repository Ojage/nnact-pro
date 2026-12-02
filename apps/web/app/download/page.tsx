"use client";

import Link from "next/link";
import { useEffect, useState } from "react";
import { ArrowLeft, Download, Laptop, RefreshCw, ShieldCheck, WifiOff } from "lucide-react";
import { BrandMark } from "@/components/brand-mark";
import { SigninLandscape } from "@/components/signin-landscape";
import { DESKTOP_DOWNLOADS, DESKTOP_RELEASES_URL, detectDesktopOs } from "@/lib/desktop-downloads";
import type { DesktopOs } from "@/lib/desktop-downloads.types";

const STEPS: Record<DesktopOs, string[]> = {
  windows: [
    "Open NNACT-Pro-Setup.exe from your downloads.",
    "Follow the installer: choose where to install and whether to add a desktop shortcut.",
    "NNACT Pro opens. Choose Sign in with browser and approve this computer.",
    "Pick your branch; the app copies its data so you can work offline.",
  ],
  linux: [
    "AppImage: right-click the file, Properties, allow running as a program, then open it. For .deb: open it with Software Install or run sudo apt install ./nnact-pro_amd64.deb.",
    "NNACT Pro opens. Choose Sign in with browser and approve this computer.",
    "Pick your branch; the app copies its data so you can work offline.",
  ],
};

export default function DownloadPage() {
  const [os, setOs] = useState<DesktopOs | null>(null);
  const [inDesktop, setInDesktop] = useState(false);

  useEffect(() => {
    setOs(detectDesktopOs());
    setInDesktop("nnactDesktop" in window);
  }, []);

  const primary = DESKTOP_DOWNLOADS.find((item) => item.os === os) ?? null;
  const stepsFor: DesktopOs = os ?? "windows";

  return (
    <div className="signin-backdrop min-h-screen px-4 pb-[34vh] pt-8 sm:pt-14">
      <SigninLandscape />
      <main className="relative mx-auto w-full max-w-3xl rounded-2xl border border-[#e7e4dc] bg-white/95 p-6 shadow-[0_24px_70px_-40px_rgba(30,30,30,0.45)] sm:p-9">
        <div className="flex items-center justify-between gap-4">
          <BrandMark size="lg" showSubtitle={false} />
          <Link href="/" className="inline-flex items-center gap-1.5 text-sm font-semibold text-[#7a5b00] hover:underline">
            <ArrowLeft className="size-4" aria-hidden="true" />
            Back to the console
          </Link>
        </div>

        <h1 className="mt-8 text-3xl font-semibold tracking-tight text-[#151515] sm:text-4xl">NNACT Pro for your computer</h1>
        <p className="mt-3 max-w-2xl text-base leading-7 text-[#5f5f5f]">
          The whole console as an app for Windows and Linux. It keeps a copy of your branch on the computer, so the front desk keeps working when
          the internet drops, and syncs everything when it's back.
        </p>

        {inDesktop ? (
          <p className="mt-6 rounded-xl bg-[#fbf6ea] px-4 py-3 text-sm text-[#3a3a3a]">You're already using the desktop app. It updates itself when a new version is out.</p>
        ) : null}

        <div className="mt-7 flex flex-wrap items-center gap-3">
          {primary ? (
            <a
              href={primary.href}
              className="inline-flex min-h-12 items-center gap-2 rounded-xl bg-[#ffd400] px-6 font-bold text-[#151515] hover:bg-[#ffe45c] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#9c7400]"
            >
              <Download className="size-5" aria-hidden="true" />
              Download for {primary.label}
            </a>
          ) : (
            <p className="text-sm text-[#5f5f5f]">Choose the download for your computer below. The app runs on Windows and Linux.</p>
          )}
        </div>

        <h2 className="mt-10 text-sm font-semibold uppercase tracking-wide text-[#5f5f5f]">All downloads</h2>
        <ul className="mt-3 grid gap-2">
          {DESKTOP_DOWNLOADS.map((item) => (
            <li key={item.id}>
              <a
                href={item.href}
                className="flex items-center gap-4 rounded-xl border border-[#e7e4dc] px-4 py-3 hover:border-[#ffd400] hover:bg-[#fffbea] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#9c7400]"
              >
                <Laptop className="size-5 shrink-0 text-[#8a6a00]" aria-hidden="true" />
                <span className="min-w-0">
                  <span className="block font-semibold text-[#151515]">{item.label}</span>
                  <span className="block text-sm text-[#5f5f5f]">{item.detail}</span>
                </span>
                <Download className="ml-auto size-4 shrink-0 text-[#5f5f5f]" aria-hidden="true" />
              </a>
            </li>
          ))}
        </ul>
        <p className="mt-3 text-sm text-[#5f5f5f]">
          Release notes and earlier versions are on{" "}
          <a href={DESKTOP_RELEASES_URL} className="font-semibold text-[#7a5b00] underline">
            GitHub
          </a>
          .
        </p>

        <h2 className="mt-10 text-lg font-semibold text-[#151515]">Install in a minute</h2>
        <ol className="mt-3 grid gap-3">
          {STEPS[stepsFor].map((step, index) => (
            <li key={step} className="flex gap-3 text-sm leading-6 text-[#3a3a3a]">
              <span className="grid size-7 shrink-0 place-items-center rounded-full bg-[#ffd400] text-xs font-bold text-[#151515]">{index + 1}</span>
              {step}
            </li>
          ))}
        </ol>

        <div className="mt-10 grid gap-4 sm:grid-cols-3">
          <div className="rounded-xl bg-[#fbf6ea] p-4">
            <WifiOff className="size-5 text-[#8a6a00]" aria-hidden="true" />
            <p className="mt-2 font-semibold text-[#151515]">Works offline</p>
            <p className="mt-1 text-sm text-[#5f5f5f]">Changes wait on the computer and sync on their own.</p>
          </div>
          <div className="rounded-xl bg-[#fbf6ea] p-4">
            <ShieldCheck className="size-5 text-[#8a6a00]" aria-hidden="true" />
            <p className="mt-2 font-semibold text-[#151515]">Signs in with your browser</p>
            <p className="mt-1 text-sm text-[#5f5f5f]">Your password is never typed into the app.</p>
          </div>
          <div className="rounded-xl bg-[#fbf6ea] p-4">
            <RefreshCw className="size-5 text-[#8a6a00]" aria-hidden="true" />
            <p className="mt-2 font-semibold text-[#151515]">Updates itself</p>
            <p className="mt-1 text-sm text-[#5f5f5f]">New versions install when you next close the app.</p>
          </div>
        </div>
      </main>
    </div>
  );
}
