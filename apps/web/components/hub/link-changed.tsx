"use client";

/**
 * "Link updated" (board 05 · live states): when the organisers add or change a session's meeting link after you last
 * saw the card, a chip says so once. The Join button already goes through the stable join link, so this is a heads-up
 * for anyone who copied the old one. The page only gets a short fingerprint of the link (linkPrint), never the link.
 */
import { useEffect, useState } from "react";

export function LinkChanged({ sessionId, print }: { sessionId: string; print: string }) {
  const [label, setLabel] = useState<string | null>(null);
  useEffect(() => {
    const key = `hub:link:${sessionId}`;
    const now = print;
    const t = setTimeout(() => {
      try {
        const before = localStorage.getItem(key);
        localStorage.setItem(key, now);
        if (before === null || before === now || now === "none") return;
        setLabel(before === "none" ? "Link added" : "Link updated");
      } catch {
        // storage blocked: no chip
      }
    }, 0);
    return () => clearTimeout(t);
  }, [sessionId, print]);
  if (!label) return null;
  return (
    <span role="status" className="pop-in inline-flex items-center gap-1 rounded-full border-2 border-ink bg-g-yellow px-2.5 py-0.5 font-mono text-xs font-bold uppercase">
      {label}
    </span>
  );
}
