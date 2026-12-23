"use client";

import { startTransition, useActionState, useState } from "react";
import { Button } from "@gdg/ui/ui/button";
import { cn } from "@gdg/ui/ui/cn";
import type { EngagementActionState } from "@gdg/core/modules/engagement";

const FACES = ["Not for me", "Meh", "Okay", "Good", "Loved it"] as const;

/** Three questions, under a minute. The action arrives bound to the registration from the server page. */
export function FeedbackForm({ action }: { action: (prev: EngagementActionState, fd: FormData) => Promise<EngagementActionState> }) {
  const [state, formAction, pending] = useActionState(action, null);
  const [rating, setRating] = useState(0);

  if (state?.ok) {
    return (
      <p role="status" className="pop-in rounded-xl border-2 border-ink bg-g-green-pastel p-4 font-medium">
        {state.message}
      </p>
    );
  }

  return (
    <form
      onSubmit={(e) => {
        e.preventDefault();
        const fd = new FormData(e.currentTarget);
        startTransition(() => formAction(fd));
      }}
      className="space-y-5"
    >
      <fieldset>
        <legend className="font-medium">How was it?</legend>
        <div className="mt-2 grid grid-cols-5 gap-2">
          {FACES.map((label, i) => {
            const value = i + 1;
            return (
              <label
                key={label}
                className={cn(
                  "flex cursor-pointer flex-col items-center gap-1 rounded-xl border-2 border-ink px-1 py-2 text-center text-xs transition-[translate,background-color,box-shadow] duration-150 has-[:focus-visible]:outline-2 has-[:focus-visible]:outline-offset-2",
                  rating === value ? "-translate-y-0.5 bg-g-yellow shadow-hard" : "bg-white hover:bg-off-white",
                )}
              >
                <input type="radio" name="rating" value={value} className="sr-only" onChange={() => setRating(value)} />
                <span className="font-mono text-lg font-bold">{value}</span>
                {label}
              </label>
            );
          })}
        </div>
      </fieldset>

      <fieldset>
        <legend className="font-medium">Would you come to the next one?</legend>
        <div className="mt-2 flex gap-3">
          {(["yes", "no"] as const).map((v) => (
            <label key={v} className="flex cursor-pointer items-center gap-2 rounded-full border-2 border-ink bg-white px-4 py-1.5 has-[:checked]:bg-ink has-[:checked]:text-white has-[:focus-visible]:outline-2">
              <input type="radio" name="wouldReturn" value={v} className="sr-only" />
              {v === "yes" ? "Yes" : "Probably not"}
            </label>
          ))}
        </div>
      </fieldset>

      <div>
        <label htmlFor="fb-comment" className="font-medium">
          Anything we should keep or change? <span className="font-normal text-ink-muted">(optional)</span>
        </label>
        <textarea id="fb-comment" name="comment" rows={3} maxLength={1000} className="mt-1 w-full rounded-xl border-2 border-ink bg-white px-3 py-2" />
        <p className="mt-1 text-xs text-ink-muted">Only the organisers see this.</p>
      </div>

      <div className="flex items-center gap-3">
        <Button type="submit" variant="pop" disabled={pending}>
          {pending ? "Sending…" : "Send feedback"}
        </Button>
        {state && !state.ok && (
          <p role="alert" className="text-sm text-g-red-text">
            {state.message}
          </p>
        )}
      </div>
    </form>
  );
}
