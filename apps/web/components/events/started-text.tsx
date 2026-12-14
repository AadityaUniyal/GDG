"use client";

import { useSyncExternalStore } from "react";

/**
 * Text that changes once a time passes ("Next up" → "On now"). The list it sits in is cached for hours, so the
 * server can't know whether the event has started; the browser checks every 30s. Renders `before` on the server
 * and during hydration, so there is no mismatch.
 */
export function StartedText({ at, before, after }: { at: string; before: string; after: string }) {
  const started = useSyncExternalStore(
    subscribe,
    () => Date.now() >= Date.parse(at),
    () => false,
  );
  return <>{started ? after : before}</>;
}

function subscribe(onChange: () => void) {
  const id = setInterval(onChange, 30_000);
  return () => clearInterval(id);
}
