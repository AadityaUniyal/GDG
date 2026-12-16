"use client";

import { useState } from "react";
import { cn } from "@gdg/ui/ui/cn";

/**
 * Shares a page: the phone's own share sheet where there is one (WhatsApp, Instagram DMs…), otherwise copies the
 * link. The result is announced to screen readers.
 */
export function ShareButton({ url, title, className }: { url: string; title: string; className?: string }) {
  const [status, setStatus] = useState<"idle" | "copied" | "failed">("idle");

  async function share() {
    if (typeof navigator.share === "function") {
      try {
        await navigator.share({ title, url });
      } catch {
        // Closing the share sheet rejects too; nothing to report.
      }
      return;
    }
    try {
      await navigator.clipboard.writeText(url);
      setStatus("copied");
    } catch {
      setStatus("failed");
    }
    setTimeout(() => setStatus("idle"), 2500);
  }

  return (
    <>
      <button
        type="button"
        onClick={share}
        className={cn(
          "flex items-center justify-center gap-2 rounded-full border-2 border-ink bg-white px-5 py-2.5 font-medium transition-[translate,background-color] hover:-translate-y-0.5 hover:bg-off-white",
          status === "copied" && "bg-g-green-pastel hover:bg-g-green-pastel",
          className,
        )}
      >
        <svg aria-hidden="true" viewBox="0 0 24 24" className="size-5" fill="none" stroke="currentColor" strokeWidth={2} strokeLinecap="round" strokeLinejoin="round">
          {status === "copied" ? (
            <path d="M5 12l5 5L20 7" />
          ) : (
            <path d="M4 12v7a1 1 0 0 0 1 1h14a1 1 0 0 0 1-1v-7M16 6l-4-4-4 4M12 2v13" />
          )}
        </svg>
        {status === "copied" ? "Link copied" : "Share with a friend"}
      </button>
      <span role="status" className="sr-only">
        {status === "copied" ? "Link copied to the clipboard" : status === "failed" ? "Couldn't copy the link" : ""}
      </span>
    </>
  );
}
