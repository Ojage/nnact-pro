"use client";

import { useState } from "react";
import { Building2, Check, Loader2 } from "lucide-react";
import { cn } from "@/lib/utils";
import type { OrganizationPickerProps } from "./organization-picker.types";

const ROLE_LABELS: Record<string, string> = {
  owner: "Owner · Propriétaire",
  dispatcher: "Dispatcher · Répartiteur",
  secretary: "Secretary · Secrétaire",
  technician: "Technician · Technicien",
};

/** The organizations one person belongs to; choosing one starts work there. */
export function OrganizationPicker({ memberships, currentMembershipId, onChoose }: OrganizationPickerProps) {
  const [pending, setPending] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  async function choose(membershipId: string) {
    if (pending) return;
    setPending(membershipId);
    setError(null);
    try {
      await onChoose(membershipId);
    } catch (err) {
      setError(err instanceof Error && err.message ? "We couldn't open this organization. Try again." : "Something went wrong.");
      setPending(null);
    }
  }

  return (
    <div>
      <ul aria-label="Your organizations" role="list" className="space-y-1">
        {memberships.map((item) => {
          const current = item.membershipId === currentMembershipId;
          return (
            <li key={item.membershipId}>
              <button
                type="button"
                aria-current={current ? "true" : undefined}
                disabled={Boolean(pending)}
                onClick={() => void choose(item.membershipId)}
                className={cn(
                  "flex min-h-14 w-full items-center gap-3 rounded-[8px] px-3 text-left text-sm transition-colors",
                  "hover:bg-[var(--shell-hover)] focus-visible:outline-2 focus-visible:outline-offset-1 focus-visible:outline-[var(--shell-focus)] disabled:opacity-60",
                  current ? "bg-[var(--shell-tint)] text-[var(--shell-accent-text)]" : "text-fg",
                )}
              >
                <Building2 className="size-5 shrink-0 text-fg-muted" aria-hidden="true" />
                <span className="min-w-0 flex-1">
                  <span className="block truncate font-medium">{item.org.name}</span>
                  <span className="block text-xs text-fg-muted">{ROLE_LABELS[item.role] ?? item.role}</span>
                </span>
                {pending === item.membershipId ? (
                  <Loader2 className="size-4 shrink-0 animate-spin" aria-label="Opening" />
                ) : current ? (
                  <Check className="size-4 shrink-0" aria-label="Current organization" />
                ) : null}
              </button>
            </li>
          );
        })}
      </ul>
      {error ? (
        <p role="alert" className="mt-3 text-sm text-[var(--danger,#b42318)]">
          {error}
        </p>
      ) : null}
    </div>
  );
}
