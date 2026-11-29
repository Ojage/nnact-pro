"use client";

import { AlertCircle, RefreshCw } from "lucide-react";
import { RESILIENCE_MESSAGES } from "@nnact/shared";
import { cn } from "@/components/ui/utils";
import { resilienceToastMessage } from "@/lib/resilience";

export interface QueryProblemProps {
  error?: unknown;
  message?: string;
  title?: string;
  onRetry?: () => void;
  retrying?: boolean;
  className?: string;
}

export function QueryProblem({
  error,
  message,
  title = "Couldn't load this data",
  onRetry,
  retrying = false,
  className,
}: QueryProblemProps) {
  const detail = message ?? resilienceToastMessage(error ?? new Error(RESILIENCE_MESSAGES.server));

  return (
    <div
      role="alert"
      className={cn(
        "flex items-start gap-3 rounded-[6px] border border-[var(--shell-border)] bg-[var(--shell-panel)] px-3 py-3 shadow-[0_1px_2px_rgba(60,64,67,0.08)]",
        className,
      )}
    >
      <AlertCircle className="mt-0.5 size-4 shrink-0 text-[#d93025] dark:text-[#f28b82]" aria-hidden="true" />
      <div className="min-w-0 flex-1">
        <p className="text-[10px] font-semibold uppercase tracking-[0.08em] text-[#d93025] dark:text-[#f28b82]">
          Error
        </p>
        <p className="mt-0.5 text-[13px] font-medium text-fg">{title}</p>
        <p className="mt-1 text-xs text-fg-muted">{detail}</p>
      </div>
      {onRetry ? (
        <button
          type="button"
          onClick={onRetry}
          disabled={retrying}
          className="inline-flex h-7 shrink-0 items-center gap-1.5 rounded-[4px] bg-[#1a73e8] px-2.5 text-xs font-medium text-white transition-colors hover:bg-[#1765cc] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#1a73e8] disabled:cursor-not-allowed disabled:opacity-60 dark:bg-[#8ab4f8] dark:text-[#202124] dark:hover:bg-[#aecbfa]"
        >
          <RefreshCw className={cn("size-3.5", retrying && "motion-safe:animate-spin")} aria-hidden="true" />
          {retrying ? "Retrying" : "Retry"}
        </button>
      ) : null}
    </div>
  );
}
