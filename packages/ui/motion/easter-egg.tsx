"use client";

import { useEffect } from "react";
import { confetti } from "./confetti";

/** Type "gdg" anywhere on the site (outside form fields) for a burst of confetti. */
export function EasterEgg() {
  useEffect(() => {
    let buffer = "";
    const onKey = (e: KeyboardEvent) => {
      const t = e.target as HTMLElement | null;
      if (e.metaKey || e.ctrlKey || e.altKey || (t && (t.isContentEditable || /^(INPUT|TEXTAREA|SELECT)$/.test(t.tagName)))) return;
      buffer = (buffer + e.key.toLowerCase()).slice(-3);
      if (buffer === "gdg") {
        buffer = "";
        confetti({ y: window.innerHeight * 0.35, count: 220 });
      }
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, []);
  return null;
}
