"use client";

import { useState, useTransition } from "react";
import type { ActionState } from "@gdg/core/modules/registrations";

export function CancelButton({ cancel }: { cancel: () => Promise<ActionState> }) {
  const [pending, startTransition] = useTransition();
  const [result, setResult] = useState<ActionState>(null);

  if (result?.ok) return <p role="status" className="mt-4 text-sm font-medium">{result.message}</p>;

  return (
    <div className="mt-2">
      {/* A quiet text action: the ticket's main action is "Show QR", and cancelling should never be the loudest thing on the card. */}
      <button
        type="button"
        className="-ml-2 inline-flex min-h-11 items-center rounded-full px-2 text-sm font-medium text-ink-muted underline underline-offset-4 hover:text-g-red-text disabled:opacity-50"
        disabled={pending}
        onClick={() => {
          if (!confirm("Cancel this registration? Your seat will go to the next person on the waitlist.")) return;
          startTransition(async () => setResult(await cancel()));
        }}
      >
        {pending ? "Cancelling…" : "Cancel registration"}
      </button>
      {result && !result.ok && <p role="alert" className="mt-2 text-sm text-g-red-text">{result.message}</p>}
    </div>
  );
}
