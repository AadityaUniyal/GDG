"use client";

import { useActionState } from "react";
import type { HubActionState } from "@gdg/core/modules/hub";
import { HubIcon } from "@/components/hub/icons";

/** "Verify and join": the server checks the pass, records the join and redirects into the call. */
export function VerifyButton({ verify, again }: { verify: () => Promise<HubActionState>; again: boolean }) {
  const [state, action, pending] = useActionState(async () => verify(), null);
  return (
    <form action={action} className="space-y-3">
      <button
        type="submit"
        disabled={pending}
        className="inline-flex min-h-12 w-full items-center justify-center gap-2 rounded-full border-2 border-ink bg-g-green px-6 text-lg font-bold shadow-[4px_4px_0_0_var(--color-ink)] transition-[translate,box-shadow] duration-150 hover:-translate-y-0.5 hover:shadow-[6px_6px_0_0_var(--color-ink)] active:translate-x-1 active:translate-y-1 active:shadow-none disabled:opacity-80"
      >
        {pending ? (
          <span aria-hidden className="size-5 rounded-full border-2 border-ink border-t-transparent motion-safe:animate-spin" />
        ) : (
          <HubIcon name="video" size={20} />
        )}
        {pending ? "Checking your pass…" : again ? "Join the call again" : "Verify and join"}
      </button>
      <p role="status" aria-live="polite" className="min-h-5 text-center text-sm font-medium text-g-red-text">
        {state?.ok === false ? state.message : null}
      </p>
    </form>
  );
}
