"use client";

import { useEffect, useState } from "react";
import { Loader2 } from "lucide-react";
import { LOADING_POLICY, RESILIENCE_MESSAGES } from "@nnact/shared";
import { cn } from "@/components/ui/utils";

export interface LoadingStateProps {
  label?: string;
  hint?: string;
  onCancel?: () => void;
  delayed?: boolean;
  className?: string;
}

export function LoadingState({
  label = "Loading",
  hint,
  onCancel,
  delayed = true,
  className,
}: LoadingStateProps) {
  const [spinnerVisible, setSpinnerVisible] = useState(!delayed);
  const [slow, setSlow] = useState(false);

  useEffect(() => {
    if (!delayed) {
      setSpinnerVisible(true);
      return;
    }
    const timer = setTimeout(() => setSpinnerVisible(true), LOADING_POLICY.spinnerDelayMs);
    return () => clearTimeout(timer);
  }, [delayed]);

  useEffect(() => {
    const timer = setTimeout(() => setSlow(true), LOADING_POLICY.slowAfterMs);
    return () => clearTimeout(timer);
  }, []);

  return (
    <div
      role="status"
      aria-live="polite"
      aria-busy="true"
      className={cn("flex flex-wrap items-center gap-2 text-xs text-fg-muted", className)}
    >
      {spinnerVisible ? (
        <Loader2
          className="size-4 shrink-0 text-[#1a73e8] motion-safe:animate-spin dark:text-[#8ab4f8]"
          aria-hidden="true"
        />
      ) : (
        <span className="size-4 shrink-0" aria-hidden="true" />
      )}
      <span className="font-medium text-fg">{label}</span>
      {slow ? (
        <span className="text-[#b06000] dark:text-[#fdd663]">{hint ?? RESILIENCE_MESSAGES.timeout}</span>
      ) : null}
      {onCancel ? (
        <button
          type="button"
          onClick={onCancel}
          className="rounded-[4px] px-2 py-1 font-medium text-[#1a73e8] transition-colors hover:bg-[#e8f0fe] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#1a73e8] dark:text-[#8ab4f8] dark:hover:bg-[#2d3b4d]"
        >
          Cancel
        </button>
      ) : null}
    </div>
  );
}
