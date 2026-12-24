"use client";
/**
 * Small client pieces for the hub management screens. Server pages render the fields and pass bound server actions;
 * these only handle pending state, messages and confirmations.
 */
import { Fragment, startTransition, useActionState, useEffect, useState, useTransition, type ReactNode } from "react";
import { useRouter } from "next/navigation";
import { Button } from "@gdg/ui/ui/button";
import { cn } from "@gdg/ui/ui/cn";
import type { ActionState } from "@gdg/core/lib/action-state";

/**
 * A form posting to a server action. Submits through a transition (so a failed save keeps what was typed, unlike a
 * plain form action, which React resets). After a success the fields remount with their default values, which by
 * then come from the refreshed server render: a "new" form clears, an edit form shows what was stored (a Meet code
 * typed as abc-defg-hij comes back as the full link). Remounting rather than form.reset(), because React ignores a
 * changed defaultValue on a <select> after its first render, so a reset would bring back the original option.
 */
export function ActionForm({
  action,
  submit,
  pendingLabel = "Saving…",
  className,
  variant = "primary",
  children,
}: {
  action: (prev: ActionState, fd: FormData) => Promise<ActionState>;
  submit: string;
  pendingLabel?: string;
  className?: string;
  variant?: "primary" | "secondary" | "pop";
  children: ReactNode;
}) {
  const [state, formAction, pending] = useActionState(action, null);
  const [generation, setGeneration] = useState(0);
  useEffect(() => {
    // eslint-disable-next-line react-hooks/set-state-in-effect -- remount the fields once per successful save
    if (state?.ok) setGeneration((g) => g + 1);
  }, [state]);
  return (
    <form
      method="post"
      className={cn("space-y-3", className)}
      onSubmit={(e) => {
        e.preventDefault();
        const fd = new FormData(e.currentTarget);
        startTransition(async () => {
          formAction(fd);
        });
      }}
    >
      <Fragment key={generation}>{children}</Fragment>
      <div className="flex flex-wrap items-center gap-3">
        <Button type="submit" variant={variant} disabled={pending}>
          {pending ? pendingLabel : submit}
        </Button>
        <p role="status" aria-live="polite" className={cn("text-sm font-medium", state?.ok === false ? "text-g-red-text" : "text-g-green-text")}>
          {pending ? null : state?.message}
        </p>
      </div>
    </form>
  );
}

/** A one-click action (remove, publish, refresh). Asks first when `confirm` is set; shows the result beside it. */
export function ActionButton({
  action,
  children,
  confirm: question,
  tone = "neutral",
  className,
}: {
  action: () => Promise<ActionState>;
  children: ReactNode;
  confirm?: string;
  tone?: "neutral" | "danger" | "go";
  className?: string;
}) {
  const [pending, start] = useTransition();
  const [msg, setMsg] = useState<ActionState>(null);
  const router = useRouter();
  return (
    <span className="inline-flex flex-wrap items-center gap-2">
      <button
        type="button"
        disabled={pending}
        onClick={() => {
          if (question && !window.confirm(question)) return;
          setMsg(null);
          start(async () => {
            const res = await action().catch(() => ({ ok: false, message: "Couldn't reach the server. Try again." }));
            setMsg(res);
            router.refresh();
          });
        }}
        className={cn(
          "min-h-9 rounded-full border-2 px-3 py-1 text-sm font-medium transition-colors disabled:opacity-50",
          tone === "danger" && "border-transparent text-g-red-text hover:bg-g-red-pastel",
          tone === "go" && "border-ink bg-g-green-pastel hover:bg-g-green",
          tone === "neutral" && "border-ink bg-white hover:bg-off-white",
          className,
        )}
      >
        {pending ? "…" : children}
      </button>
      {msg && !msg.ok && (
        <span role="status" className="text-sm text-g-red-text">
          {msg.message}
        </span>
      )}
    </span>
  );
}
