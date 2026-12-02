"use client";

import { FlaskConical } from "lucide-react";
import { useMyEnvironmentQuery, useSelectEnvironmentMutation } from "@/lib/environments";
import type { EnvironmentKind } from "@/lib/environments";

/** Switches this person's environment, then reloads so no screen mixes the two. */
function useSwitchEnvironment() {
  const [select, state] = useSelectEnvironmentMutation();
  return {
    pending: state.isLoading,
    failed: state.isError,
    switchTo: async (environment: EnvironmentKind) => {
      await select(environment).unwrap();
      window.location.assign("/");
    },
  };
}

/**
 * Always visible while working in the sandbox, so the environment is never in
 * doubt. Renders nothing in production.
 */
export function EnvironmentBar() {
  const { data } = useMyEnvironmentQuery();
  const { switchTo, pending, failed } = useSwitchEnvironment();
  if (data?.current !== "sandbox") return null;
  return (
    <div
      role="status"
      className="flex shrink-0 flex-wrap items-center gap-x-3 gap-y-1 border-y border-[var(--shell-accent-text)] bg-[var(--shell-tint)] px-3 py-2 text-sm text-[var(--shell-accent-text)] sm:px-4"
    >
      <FlaskConical className="size-4 shrink-0" aria-hidden="true" />
      <span className="font-semibold">Sandbox · Bac à sable</span>
      <span className="min-w-0 flex-1">
        Training data only. Messages and payments are simulated. · Données d&apos;entraînement : messages et paiements simulés.
      </span>
      <button
        type="button"
        disabled={pending}
        onClick={() => void switchTo("production").catch(() => undefined)}
        className="rounded-full border border-[var(--shell-accent-text)] px-3 py-1 text-xs font-semibold hover:bg-[var(--shell-hover)] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--shell-focus)] disabled:opacity-60"
      >
        {pending ? "Switching…" : "Back to production"}
      </button>
      {failed ? <span role="alert" className="w-full text-xs">We couldn&apos;t switch. Try again.</span> : null}
    </div>
  );
}

/** Account-menu entry that moves this person (only) into the sandbox. */
export function useSandboxEntry() {
  const { data } = useMyEnvironmentQuery();
  const { switchTo, pending } = useSwitchEnvironment();
  const available = data?.current === "production" && data.sandboxAvailable;
  return { available: Boolean(available), pending, open: () => switchTo("sandbox").catch(() => undefined) };
}
