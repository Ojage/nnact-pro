"use client";

import Link from "next/link";
import { useEffect, useState } from "react";
import { Download, RefreshCw, ShieldCheck, WifiOff } from "lucide-react";
import { BrandMark } from "@/components/brand-mark";
import { SigninLandscape } from "@/components/signin-landscape";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { DESKTOP_DOWNLOADS, DESKTOP_RELEASES_URL, detectDesktopOs } from "@/lib/desktop-downloads";
import type { DesktopOs } from "@/lib/desktop-downloads.types";

const STEPS: Record<DesktopOs, string[]> = {
  windows: [
    "Open NNACT-Pro-Setup.exe and follow the installer.",
    "Choose Sign in with browser, then approve this computer.",
    "Pick your branch. Its data downloads so you can work offline.",
  ],
  linux: [
    "Open the AppImage (allow it to run as a program first), or install the .deb with Software Install.",
    "Choose Sign in with browser, then approve this computer.",
    "Pick your branch. Its data downloads so you can work offline.",
  ],
};

const PROMISES = [
  { icon: WifiOff, text: "Works offline, syncs later" },
  { icon: ShieldCheck, text: "Signs in with your browser" },
  { icon: RefreshCw, text: "Updates itself" },
];

export default function DownloadPage() {
  const [os, setOs] = useState<DesktopOs | null>(null);
  const [inDesktop, setInDesktop] = useState(false);

  useEffect(() => {
    setOs(detectDesktopOs());
    setInDesktop("nnactDesktop" in window);
  }, []);

  const primary = DESKTOP_DOWNLOADS.find((item) => item.os === os) ?? DESKTOP_DOWNLOADS[0];
  const others = DESKTOP_DOWNLOADS.filter((item) => item.id !== primary?.id);

  return (
    <div className="signin-backdrop flex min-h-dvh items-center justify-center p-4">
      <SigninLandscape />
      <Card className="relative w-full max-w-3xl">
        <CardHeader>
          <div className="mb-2 flex items-center justify-between gap-4">
            <BrandMark size="lg" showSubtitle={false} />
            <Button asChild variant="ghost" size="sm">
              <Link href="/">Back to the console</Link>
            </Button>
          </div>
          <CardTitle>NNACT Pro for your computer</CardTitle>
          <CardDescription>
            The whole console as an app for Windows and Linux. It keeps your branch on the computer, so the front desk keeps working when the internet drops.
          </CardDescription>
        </CardHeader>

        <CardContent className="grid gap-6 md:grid-cols-[1fr_1fr] md:gap-8">
          <section aria-labelledby="download-heading" className="grid content-start gap-3">
            <h2 id="download-heading" className="sr-only">
              Downloads
            </h2>
            {inDesktop ? <p className="rounded-lg bg-surface-200 px-3 py-2 text-sm text-fg-muted">You're using the desktop app. It updates itself.</p> : null}
            {primary ? (
              <Button asChild size="lg" className="w-full">
                <a href={primary.href}>
                  <Download aria-hidden="true" />
                  Download for {primary.label}
                </a>
              </Button>
            ) : null}
            {primary ? <p className="-mt-1 text-center text-xs text-fg-muted">{primary.detail}</p> : null}
            <div className="grid gap-2">
              {others.map((item) => (
                <Button key={item.id} asChild variant="outline" className="h-auto w-full justify-between py-2.5">
                  <a href={item.href}>
                    <span className="grid text-left">
                      <span className="font-medium">{item.label}</span>
                      <span className="text-xs font-normal text-fg-muted">{item.detail}</span>
                    </span>
                    <Download aria-hidden="true" className="shrink-0" />
                  </a>
                </Button>
              ))}
            </div>
            <p className="text-xs text-fg-muted">
              Release notes and earlier versions are on{" "}
              <a href={DESKTOP_RELEASES_URL} className="font-medium text-fg underline underline-offset-2">
                GitHub
              </a>
              .
            </p>
          </section>

          <section aria-labelledby="install-heading" className="grid content-start gap-3">
            <h2 id="install-heading" className="text-sm font-semibold text-fg">
              Install in a minute
            </h2>
            <ol className="grid gap-2.5">
              {STEPS[os ?? "windows"].map((step, index) => (
                <li key={step} className="flex gap-3 text-sm leading-5 text-fg-muted">
                  <span className="grid size-6 shrink-0 place-items-center rounded-full bg-primary text-xs font-bold text-primary-foreground">{index + 1}</span>
                  {step}
                </li>
              ))}
            </ol>
            <ul className="mt-1 grid gap-2 border-t border-border pt-3">
              {PROMISES.map(({ icon: Icon, text }) => (
                <li key={text} className="flex items-center gap-2.5 text-sm text-fg">
                  <Icon className="size-4 shrink-0 text-fg-muted" aria-hidden="true" />
                  {text}
                </li>
              ))}
            </ul>
          </section>
        </CardContent>
      </Card>
    </div>
  );
}
