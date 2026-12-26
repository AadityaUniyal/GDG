"use client";

/** Copy a command in the hub (board 12: "cherry-pick" copy). The icon flips to a tick and a toast confirms it. */
import { useState } from "react";
import { HubIcon } from "./icons";
import { toast } from "./toast";

export function HubCopy({ text, label = "Copy" }: { text: string; label?: string }) {
  const [copied, setCopied] = useState(false);
  return (
    <button
      type="button"
      onClick={async () => {
        try {
          await navigator.clipboard.writeText(text);
          setCopied(true);
          setTimeout(() => setCopied(false), 1600);
          toast({ command: "git cherry-pick", title: "Copied. Paste it in your terminal." });
        } catch {
          // Clipboard blocked (insecure context or permissions): the text is visible to copy by hand.
          toast({ tone: "error", title: "Couldn't copy here. Select the text and copy it by hand." });
        }
      }}
      className="inline-flex min-h-9 items-center gap-1.5 rounded-full border-2 border-ink bg-white px-3 text-sm font-medium transition-[translate] duration-150 hover:bg-off-white active:scale-[0.96]"
    >
      <span key={copied ? "y" : "n"} className="pop-in inline-flex">
        <HubIcon name={copied ? "check" : "copy"} size={14} />
      </span>
      <span>{copied ? "Copied" : label}</span>
    </button>
  );
}
