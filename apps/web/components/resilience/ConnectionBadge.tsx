"use client";

import { cn } from "@/components/ui/utils";
import type { AgentOfficeConnection } from "@/lib/agent-office/stream";

const STATES = {
  idle: {
    label: "Not connected",
    dot: "bg-[#9aa0a6] dark:bg-[#9aa0a6]",
    text: "text-fg-muted",
  },
  connecting: {
    label: "Connecting",
    dot: "bg-[#1a73e8] dark:bg-[#8ab4f8]",
    text: "text-[#1a73e8] dark:text-[#8ab4f8]",
  },
  live: {
    label: "Live",
    dot: "bg-[#188038] dark:bg-[#81c995]",
    text: "text-[#188038] dark:text-[#81c995]",
  },
  reconnecting: {
    label: "Reconnecting",
    dot: "bg-[#f9ab00] dark:bg-[#fdd663]",
    text: "text-[#b06000] dark:text-[#fdd663]",
  },
  polling: {
    label: "Polling",
    dot: "bg-[#f9ab00] dark:bg-[#fdd663]",
    text: "text-[#b06000] dark:text-[#fdd663]",
  },
} as const;

export interface ConnectionBadgeProps {
  state: AgentOfficeConnection;
  className?: string;
}

export function ConnectionBadge({ state, className }: ConnectionBadgeProps) {
  const config = STATES[state];

  return (
    <span
      className={cn(
        "inline-flex items-center gap-1.5 rounded-[4px] border border-[var(--shell-border)] bg-[var(--shell-panel)] px-2 py-0.5 text-[10px] font-medium uppercase tracking-[0.06em]",
        config.text,
        className,
      )}
    >
      <span className={cn("size-1.5 rounded-full", config.dot)} aria-hidden="true" />
      {config.label}
    </span>
  );
}
