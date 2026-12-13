"use client";

import { useState, useTransition } from "react";
import { Button } from "@gdg/ui/ui/button";
import type { ActionState } from "@gdg/core/modules/registrations";

export function CancelButton({ cancel }: { cancel: () => Promise<ActionState> }) {
  const [pending, startTransition] = useTransition();
  const [result, setResult] = useState<ActionState>(null);

  if (result?.ok) return <p role="status" className="mt-4 text-sm font-medium">{result.message}</p>;

  return (
    <div className="mt-4">
      <Button
        variant="secondary"
        disabled={pending}
        onClick={() => {
          if (!confirm("Cancel this registration? Your seat will go to the next person on the waitlist.")) return;
          startTransition(async () => setResult(await cancel()));
        }}
      >
        {pending ? "Cancelling…" : "Cancel registration"}
      </Button>
      {result && !result.ok && <p role="alert" className="mt-2 text-sm text-g-red-text">{result.message}</p>}
    </div>
  );
}
