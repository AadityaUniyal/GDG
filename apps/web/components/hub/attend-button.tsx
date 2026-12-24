"use client";

import { useActionState } from "react";
import { cn } from "@gdg/ui/ui/cn";
import type { HubActionState } from "@gdg/core/modules/hub";
import { HubIcon } from "./icons";

/**
 * "I'm here" (board section 04): one tap during a live session records attendance and any attendance points. While
 * it saves the button shows a spinner; once marked, a green stamp lands at -4° (with a thud only when you just
 * tapped it; a mark from earlier is simply shown). Points are stated on the stamp, not animated away.
 */
export function AttendButton({ mark, attended, points }: { mark: () => Promise<HubActionState>; attended: boolean; points: number }) {
  const [state, action, pending] = useActionState(async () => mark(), null);
  const justMarked = state?.ok === true;
  if (attended || justMarked) {
    return (
      <span
        role="status"
        className={cn(
          "inline-flex min-h-11 items-center gap-2 rounded-full border-[3px] border-g-green-text bg-g-green-pastel px-4 font-bold text-g-green-text",
          justMarked ? "hub-stamp" : "-rotate-[4deg]",
        )}
      >
        <HubIcon name="check" size={18} strokeWidth={3} />
        Marked present{justMarked && points > 0 ? ` · +${points} pts` : ""}
      </span>
    );
  }
  return (
    <form action={action} className="flex flex-wrap items-center gap-2">
      <button
        type="submit"
        disabled={pending}
        className="inline-flex min-h-11 items-center gap-2 rounded-full border-2 border-ink bg-white px-5 font-bold shadow-[3px_3px_0_0_var(--color-ink)] transition-[translate,box-shadow] duration-150 hover:-translate-y-0.5 active:translate-x-1 active:translate-y-1 active:shadow-none disabled:opacity-80"
      >
        {pending ? (
          <span aria-hidden className="size-4 rounded-full border-2 border-ink border-t-transparent motion-safe:animate-spin" />
        ) : (
          <HubIcon name="hand" size={18} />
        )}
        {pending ? "Checking in…" : points > 0 ? `I'm here · +${points}` : "I'm here"}
      </button>
      <span role="status" aria-live="polite" className={cn("text-sm", state?.ok === false ? "text-g-red-text" : "text-ink-muted")}>
        {state?.ok === false ? state.message : null}
      </span>
    </form>
  );
}
