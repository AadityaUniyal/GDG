"use client";

import { useEffect } from "react";

/**
 * Streamed sections arrive after the browser has already tried to jump to the URL's #hash, so the jump is lost.
 * Render this inside the section: once it mounts, it scrolls there if the hash matches.
 */
export function ScrollToHash({ id }: { id: string }) {
  useEffect(() => {
    if (window.location.hash === `#${id}`) document.getElementById(id)?.scrollIntoView({ block: "start" });
  }, [id]);
  return null;
}
