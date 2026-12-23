"use client";

import { startTransition, useActionState, useState } from "react";
import type { ActionState } from "@gdg/core/lib/action-state";

const DOMAINS = [
  ["tech", "Tech"],
  ["events", "Events"],
  ["design", "Design"],
  ["content", "Content"],
  ["pr", "Outreach & PR"],
  ["ops", "Operations"],
  ["leadership", "Organizers"],
] as const;

const field = "mt-1 min-h-11 w-full rounded-xl border border-ink/20 bg-white px-3 focus:border-ink";

/** Post a core-team role. It appears in the "Want in?" section of the public Team page. */
export function OpeningForm({ action }: { action: (prev: ActionState, fd: FormData) => Promise<ActionState> }) {
  const [state, formAction, pending] = useActionState(action, null);
  // Remount the (uncontrolled) form after each successful post to clear it. Adjusting state during render avoids an effect.
  const [seen, setSeen] = useState(state);
  const [formKey, setFormKey] = useState(0);
  if (state !== seen) {
    setSeen(state);
    if (state?.ok) setFormKey((k) => k + 1);
  }
  const err = (k: string) => state?.fieldErrors?.[k];

  return (
    <form
      key={formKey}
      noValidate
      // onSubmit, not action=: React resets uncontrolled fields after a form action, which would wipe them on a validation error.
      onSubmit={(e) => {
        e.preventDefault();
        const fd = new FormData(e.currentTarget);
        startTransition(() => formAction(fd));
      }} className="space-y-4 console-card rounded-2xl border border-ink/10 bg-white p-5">
      <h2 className="font-medium">Post a role</h2>
      <div className="grid gap-4 sm:grid-cols-[2fr_1fr]">
        <div>
          <label htmlFor="o-title" className="text-sm font-medium">Role</label>
          <input id="o-title" name="title" maxLength={80} placeholder="Android lead" className={field} aria-invalid={Boolean(err("title"))} />
          {err("title") && <p className="mt-1 text-sm text-g-red-text">{err("title")}</p>}
        </div>
        <div>
          <label htmlFor="o-domain" className="text-sm font-medium">Team</label>
          <select id="o-domain" name="domain" defaultValue="tech" className={field}>
            {DOMAINS.map(([v, l]) => (
              <option key={v} value={v}>{l}</option>
            ))}
          </select>
        </div>
      </div>
      <div>
        <label htmlFor="o-desc" className="text-sm font-medium">What they&apos;ll do</label>
        <textarea id="o-desc" name="description" rows={3} maxLength={600} className="mt-1 w-full rounded-xl border border-ink/20 px-3 py-2 focus:border-ink" aria-invalid={Boolean(err("description"))} />
        {err("description") && <p className="mt-1 text-sm text-g-red-text">{err("description")}</p>}
      </div>
      <div className="grid gap-4 sm:grid-cols-2">
        <div>
          <label htmlFor="o-url" className="text-sm font-medium">Application form (optional)</label>
          <input id="o-url" name="applyUrl" type="url" placeholder="https://forms.gle/…" className={field} aria-invalid={Boolean(err("applyUrl"))} />
          {err("applyUrl") ? (
            <p className="mt-1 text-sm text-g-red-text">{err("applyUrl")}</p>
          ) : (
            <p className="mt-1 text-xs text-ink-muted">Leave empty to say “talk to us at an event”.</p>
          )}
        </div>
        <div>
          <label htmlFor="o-close" className="text-sm font-medium">Closes (optional, IST)</label>
          <input id="o-close" name="closesAt" type="datetime-local" className={field} />
        </div>
      </div>
      <div className="flex items-center gap-4">
        <button type="submit" disabled={pending} className="min-h-11 rounded-xl bg-ink px-5 font-medium text-white disabled:opacity-50">
          {pending ? "Posting…" : "Post role"}
        </button>
        <p role="status" aria-live="polite" className={state?.ok === false ? "text-sm text-g-red-text" : "text-sm text-ink-muted"}>
          {state?.message}
        </p>
      </div>
    </form>
  );
}
