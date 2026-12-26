"use client";

/**
 * Hub motion bookkeeping (board 07 motion system): entrances play the first time a page is seen in this visit, not on
 * every navigation back to it, and every loop pauses while the tab is hidden. Renders nothing.
 */
import { usePathname } from "next/navigation";
import { useEffect, useLayoutEffect } from "react";
import { bindVisibility } from "./motion";

const seen = new Set<string>();
const SEEN_AFTER_MS = 1200; // the longest entrance (crown drop: 420 ms delay + 420 ms) plus room

export function HubMotionGate() {
  const path = usePathname();

  // Before paint, so a page seen earlier in the visit shows its end state at once instead of snapping to it. A page
  // counts as seen once its entrances have had time to play (and a repeated effect run can't mark it early).
  useLayoutEffect(() => {
    const root = document.documentElement;
    if (seen.has(path)) {
      root.dataset.hubSeen = "true";
      return;
    }
    delete root.dataset.hubSeen;
    const t = setTimeout(() => seen.add(path), SEEN_AFTER_MS);
    return () => clearTimeout(t);
  }, [path]);

  useEffect(() => {
    bindVisibility();
    return () => {
      delete document.documentElement.dataset.hubSeen;
    };
  }, []);

  return null;
}
