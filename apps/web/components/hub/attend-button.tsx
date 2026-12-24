"use client";

import { useActionState } from "react";
import { cn } from "@gdg/ui/ui/cn";
import type { HubActionState } from "@gdg/core/modules/hub";

/** "I'm here": one tap during a live session records online attendance (and any attendance points). */
export function AttendButton({ mark, attended, points }: { mark: () => Promise<HubActionState>; attended: boolean; points: number }) {
  const [state, action, pending] = useActionState(async () => mark(), null);
  const done = attended || state?.ok === true;
  return (
    <form action={action} className="flex flex-wrap items-center gap-2">
      <button
        type="submit"
        disabled={pending || done}
        className={cn(
          "inline-flex min-h-11 items-center gap-2 rounded-full border-2 border-ink px-5 font-medium transition-[translate,box-shadow] duration-150",
          done ? "bg-g-green-pastel" : "bg-white shadow-[3px_3px_0_0_var(--color-ink)] hover:-translate-y-0.5 active:translate-y-0.5 active:shadow-none",
        )}
      >
        <span aria-hidden className={cn("grid size-5 place-items-center rounded-full border-2 border-ink text-xs", done && "bg-g-green text-white pop-in")}>
          {done ? "✓" : ""}
        </span>
        {pending ? "Marking…" : done ? "Marked as here" : points > 0 ? `I'm here (+${points})` : "I'm here"}
      </button>
      <span role="status" aria-live="polite" className={cn("text-sm", state?.ok === false ? "text-g-red-text" : "text-ink-muted")}>
        {state?.message}
      </span>
    </form>
  );
}
