"use client";

import { CloudOff, Gauge, Timer, WifiOff, X } from "lucide-react";
import { RESILIENCE_MESSAGES } from "@nnact/shared";
import { cn } from "@/components/ui/utils";

export type ResilienceBannerKind = "offline" | "degraded" | "rate-limited" | "slow";

const BANNERS = {
  offline: {
    label: "Offline",
    message: RESILIENCE_MESSAGES.offlineCached,
    icon: WifiOff,
    accent: "text-[var(--fg-muted)]",
    iconColor: "text-[#5f6368] dark:text-[#9aa0a6]",
  },
  degraded: {
    label: "Degraded service",
    message: RESILIENCE_MESSAGES.unavailable,
    icon: CloudOff,
    accent: "text-[#b06000] dark:text-[#fdd663]",
    iconColor: "text-[#f9ab00] dark:text-[#fdd663]",
  },
  "rate-limited": {
    label: "Rate limit",
    message: RESILIENCE_MESSAGES.rateLimited,
    icon: Gauge,
    accent: "text-[#b06000] dark:text-[#fdd663]",
    iconColor: "text-[#f9ab00] dark:text-[#fdd663]",
  },
  slow: {
    label: "Slow response",
    message: RESILIENCE_MESSAGES.timeout,
    icon: Timer,
    accent: "text-[#b06000] dark:text-[#fdd663]",
    iconColor: "text-[#f9ab00] dark:text-[#fdd663]",
  },
} as const;

export interface ResilienceBannerProps {
  kind: ResilienceBannerKind;
  message?: string;
  actionLabel?: string;
  onAction?: () => void;
  onDismiss?: () => void;
  className?: string;
}

export function ResilienceBanner({
  kind,
  message,
  actionLabel,
  onAction,
  onDismiss,
  className,
}: ResilienceBannerProps) {
  const banner = BANNERS[kind];
  const Icon = banner.icon;

  return (
    <div
      role="status"
      className={cn(
        "flex items-start gap-2.5 rounded-[6px] border border-[var(--shell-border)] bg-[var(--shell-panel)] px-3 py-2 shadow-[0_1px_2px_rgba(60,64,67,0.08)]",
        className,
      )}
    >
      <Icon className={cn("mt-0.5 size-4 shrink-0", banner.iconColor)} aria-hidden="true" />
      <div className="min-w-0 flex-1">
        <p className={cn("text-[10px] font-semibold uppercase tracking-[0.08em]", banner.accent)}>
          {banner.label}
        </p>
        <p className="mt-0.5 text-xs text-fg-muted">{message ?? banner.message}</p>
      </div>
      {onAction ? (
        <button
          type="button"
          onClick={onAction}
          className="shrink-0 rounded-[4px] px-2 py-1 text-xs font-medium text-[#1a73e8] transition-colors hover:bg-[#e8f0fe] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#1a73e8] dark:text-[#8ab4f8] dark:hover:bg-[#2d3b4d]"
        >
          {actionLabel ?? "Retry"}
        </button>
      ) : null}
      {onDismiss ? (
        <button
          type="button"
          onClick={onDismiss}
          aria-label="Dismiss"
          className="shrink-0 rounded-[4px] p-1 text-fg-muted transition-colors hover:bg-[var(--shell-hover)] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#1a73e8]"
        >
          <X className="size-3.5" aria-hidden="true" />
        </button>
      ) : null}
    </div>
  );
}
