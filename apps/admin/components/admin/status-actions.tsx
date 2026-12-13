"use client";

import { useRouter } from "next/navigation";
import { useState, useTransition } from "react";
import { Button } from "@gdg/ui/ui/button";
import type { AdminActionState, EventTransition } from "@gdg/core/modules/events";

const LABELS: Record<EventTransition, { label: string; confirm?: string; variant: "primary" | "secondary" }> = {
  publish: { label: "Publish (show on site)", variant: "primary" },
  open: { label: "Open registration now", variant: "primary" },
  close: { label: "Close registration", variant: "secondary", confirm: "Close registration? People will no longer be able to sign up." },
  reopen: { label: "Reopen registration", variant: "secondary" },
  complete: { label: "Mark completed", variant: "secondary", confirm: "Mark this event as completed?" },
  unpublish: { label: "Unpublish (back to draft)", variant: "secondary" },
  cancel: {
    label: "Cancel event",
    variant: "secondary",
    confirm: "Cancel this event? Everyone registered will be emailed. This can't be undone.",
  },
};

export function StatusActions({
  transitions,
  run,
}: {
  transitions: EventTransition[];
  run: (t: EventTransition) => Promise<AdminActionState>;
}) {
  const [pending, start] = useTransition();
  const [state, setState] = useState<AdminActionState>(null);
  const router = useRouter();

  return (
    <div>
      <div className="flex flex-wrap gap-2">
        {transitions.map((t) => (
          <Button
            key={t}
            variant={LABELS[t].variant}
            disabled={pending}
            className={t === "cancel" ? "text-g-red-text" : undefined}
            onClick={() => {
              if (LABELS[t].confirm && !confirm(LABELS[t].confirm)) return;
              start(async () => {
                const res = await run(t);
                setState(res);
                router.refresh();
              });
            }}
          >
            {LABELS[t].label}
          </Button>
        ))}
      </div>
      <div role="status" aria-live="polite" className="mt-3">
        {state && (
          <p className={`font-medium ${state.ok ? "text-g-green-text" : "text-g-red-text"}`}>{state.message}</p>
        )}
        {state && !state.ok && state.details && (
          <ul className="mt-1 list-disc pl-6 text-sm text-g-red-text">
            {state.details.map((d) => <li key={d}>{d}</li>)}
          </ul>
        )}
      </div>
    </div>
  );
}
