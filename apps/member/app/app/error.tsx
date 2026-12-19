"use client"; // Error boundaries must be Client Components.

import { useEffect } from "react";
import { Button, ButtonLink } from "@gdg/ui/ui/button";
import { EmptyState } from "@gdg/ui/ui/empty-state";

/** An unexpected error in a GDG Pass page: keeps the rail and tab bar, offers a retry and a way home. */
export default function ErrorPage({ error, retry }: { error: unknown; retry: () => void }) {
  useEffect(() => {
    console.error(error);
  }, [error]);
  // Server errors arrive with a generic message; the digest matches the server log, so it's worth showing to report.
  const digest = error instanceof Error && "digest" in error && typeof error.digest === "string" ? error.digest : null;

  return (
    <div className="rise-in mx-auto max-w-lg rounded-[var(--radius-card)] border-2 border-ink bg-white px-6 shadow-hard">
      <EmptyState
        title="Something went wrong"
        mood="oops"
        action={
          <span className="flex flex-wrap justify-center gap-3">
            <Button type="button" variant="pop" onClick={() => retry()}>
              Try again
            </Button>
            <ButtonLink href="/app" variant="secondary">
              Back to your pass
            </ButtonLink>
          </span>
        }
      >
        This page didn&apos;t load. Try again in a moment; if it keeps happening, let the organisers know.
        {digest && <span className="mt-2 block font-mono text-xs">Ref: {digest}</span>}
      </EmptyState>
    </div>
  );
}
