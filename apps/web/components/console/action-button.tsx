"use client";

import { useRouter } from "next/navigation";
import { useTransition, type ReactNode } from "react";
import type { ActionState } from "@gdg/core/lib/action-state";
import { cn } from "@gdg/ui/ui/cn";

/** A button that runs a bound server action, optionally after a confirm, then refreshes the page. */
export function ActionButton({
  run,
  confirmText,
  children,
  tone = "default",
  className,
}: {
  run: () => Promise<ActionState>;
  confirmText?: string;
  children: ReactNode;
  tone?: "default" | "danger" | "primary";
  className?: string;
}) {
  const [pending, start] = useTransition();
  const router = useRouter();
  return (
    <button
      type="button"
      disabled={pending}
      onClick={() => {
        if (confirmText && !confirm(confirmText)) return;
        start(async () => {
          const res = await run();
          if (res && !res.ok) alert(res.message);
          router.refresh();
        });
      }}
      className={cn(
        "inline-flex min-h-9 items-center gap-1.5 rounded-lg border px-3 text-sm font-medium whitespace-nowrap transition-colors disabled:opacity-50",
        tone === "danger" && "border-transparent text-g-red-text hover:bg-g-red-pastel",
        tone === "primary" && "border-ink bg-ink text-white hover:bg-black",
        tone === "default" && "border-ink/15 bg-white hover:border-ink/40",
        className,
      )}
    >
      {pending ? "…" : children}
    </button>
  );
}
