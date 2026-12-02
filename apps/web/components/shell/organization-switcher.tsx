"use client";

import { useEffect, useRef, useState } from "react";
import { Building2, ChevronDown, X } from "lucide-react";
import { OrganizationPicker } from "@/components/auth/organization-picker";
import { listMemberships, switchOrganization } from "@/lib/api";
import type { MembershipOption } from "@/lib/api";
import { useSessionUser } from "@/lib/use-session-user";

/**
 * Organization switcher for people who belong to several organizations.
 * Hidden for everyone with a single membership. Switching mints a new
 * session for the chosen membership and reloads, so nothing from the
 * previous organization stays on screen.
 */
export function OrganizationSwitcher() {
  const { user } = useSessionUser();
  const ref = useRef<HTMLDialogElement>(null);
  const [memberships, setMemberships] = useState<MembershipOption[]>([]);

  useEffect(() => {
    if (!user) return;
    let cancelled = false;
    listMemberships()
      .then((result) => {
        if (!cancelled) setMemberships(result.memberships);
      })
      .catch(() => {
        if (!cancelled) setMemberships([]);
      });
    return () => {
      cancelled = true;
    };
  }, [user?.id]);

  if (memberships.length < 2) return null;
  const current = memberships.find((item) => item.org.id === user?.orgId) ?? null;

  return (
    <>
      <button
        type="button"
        onClick={() => ref.current?.showModal()}
        aria-label={`Organization: ${current?.org.name ?? "choose"}. Change organization`}
        className="inline-flex h-9 min-w-0 max-w-[8rem] items-center gap-2 rounded-full border border-[var(--shell-border)] bg-[var(--shell-panel)] pl-2.5 pr-2 text-sm text-fg hover:bg-[var(--shell-hover)] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--shell-focus)] sm:max-w-[14rem] sm:pl-3"
      >
        <Building2 className="size-4 shrink-0 text-fg-muted" aria-hidden="true" />
        <span className="truncate font-medium">{current?.org.name ?? "Organization"}</span>
        <ChevronDown className="size-4 shrink-0 text-fg-muted" aria-hidden="true" />
      </button>
      <dialog
        ref={ref}
        aria-label="Change organization"
        className="m-auto max-h-[min(36rem,calc(100dvh-2rem))] w-[min(32rem,calc(100vw-2rem))] max-w-none overflow-hidden rounded-[12px] border border-[var(--shell-border)] bg-[var(--shell-panel)] p-0 text-fg shadow-2xl"
        onClick={(event) => {
          if (event.target === event.currentTarget) ref.current?.close();
        }}
      >
        <div className="flex items-start justify-between gap-4 border-b border-[var(--shell-border)] p-5">
          <div className="min-w-0">
            <h2 className="text-lg font-medium tracking-[-0.01em]">Change organization</h2>
            <p className="mt-1 text-sm text-fg-muted">Each organization keeps its own data, role and branches.</p>
          </div>
          <button
            type="button"
            autoFocus
            onClick={() => ref.current?.close()}
            aria-label="Close organization switcher"
            className="grid size-9 shrink-0 place-items-center rounded-full text-fg-muted hover:bg-[var(--shell-hover)] hover:text-fg focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--shell-focus)]"
          >
            <X className="size-5" aria-hidden="true" />
          </button>
        </div>
        <div className="max-h-80 overflow-y-auto p-5">
          <OrganizationPicker
            memberships={memberships}
            currentMembershipId={current?.membershipId ?? null}
            onChoose={async (membershipId) => {
              if (membershipId === current?.membershipId) {
                ref.current?.close();
                return;
              }
              await switchOrganization(membershipId);
              // A full load drops every cached screen of the previous organization.
              window.location.assign("/");
            }}
          />
        </div>
      </dialog>
    </>
  );
}
