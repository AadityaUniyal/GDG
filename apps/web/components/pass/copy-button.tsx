"use client";

import { useState } from "react";
import { Icon } from "../icons";

export function CopyButton({ text, label = "Copy" }: { text: string; label?: string }) {
  const [copied, setCopied] = useState(false);
  return (
    <button
      type="button"
      onClick={async () => {
        try {
          await navigator.clipboard.writeText(text);
          setCopied(true);
          setTimeout(() => setCopied(false), 1600);
        } catch {
          // Clipboard blocked (insecure context or permissions): the text is visible to copy by hand.
        }
      }}
      className="inline-flex min-h-9 items-center gap-1.5 rounded-full border-2 border-ink bg-white px-3 text-sm font-medium hover:bg-off-white"
    >
      <Icon name={copied ? "check" : "copy"} size={14} />
      <span aria-live="polite">{copied ? "Copied" : label}</span>
    </button>
  );
}

export function PrintButton() {
  return (
    <button type="button" onClick={() => window.print()} className="press inline-flex min-h-11 items-center gap-2 rounded-full border-2 border-ink bg-ink px-5 font-medium text-white">
      <Icon name="print" size={18} /> Print or save as PDF
    </button>
  );
}
