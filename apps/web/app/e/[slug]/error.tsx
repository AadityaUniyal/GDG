"use client"; // Error boundaries must be Client Components.

import { useEffect } from "react";
import { HubTrouble } from "@/components/hub/hub-trouble";

/** An unexpected error in a hub page: the header and tabs stay, with a retry and a way back to the hub home. */
export default function HubError({ error, retry }: { error: unknown; retry: () => void }) {
  useEffect(() => {
    console.error(error);
  }, [error]);
  // Server errors arrive with a generic message; the digest matches the server log, so it's worth showing to report.
  const digest = error instanceof Error && "digest" in error && typeof error.digest === "string" ? error.digest : null;

  return (
    <HubTrouble
      kind="error"
      title="This page didn't load"
      command="git pull"
      output={`error: the page failed to load${digest ? ` (ref ${digest})` : ""}. Try again in a moment.`}
      action={
        <button
          type="button"
          onClick={() => retry()}
          className="inline-flex min-h-11 items-center gap-2 rounded-full border-2 border-ink bg-g-yellow px-5 font-bold shadow-[4px_4px_0_0_var(--color-ink)] transition-[translate,box-shadow] duration-150 hover:-translate-y-0.5 hover:shadow-[6px_6px_0_0_var(--color-ink)] active:translate-x-1 active:translate-y-1 active:shadow-none"
        >
          Try again
        </button>
      }
    >
      Something went wrong on our side. If it keeps happening, tell the organisers{digest ? " and share the ref below" : ""}.
    </HubTrouble>
  );
}
