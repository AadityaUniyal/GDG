"use client";

import { startTransition, useActionState, useId, useState } from "react";
import type { ActionState } from "@gdg/core/lib/action-state";
import { cn } from "@gdg/ui/ui/cn";

export type ProjectValues = {
  title: string;
  summary: string;
  repoUrl: string;
  demoUrl: string;
  eventId: string;
  tech: string;
  isPublished: boolean;
};

export const emptyProject: ProjectValues = { title: "", summary: "", repoUrl: "", demoUrl: "", eventId: "", tech: "", isPublished: true };

const inputCls = "min-h-11 w-full rounded-xl border-2 border-ink bg-white px-3";

/** Create or edit one project. `action` arrives bound (to null for a new one) from the server page. */
export function ProjectForm({
  action,
  initial,
  events,
  submitLabel,
  onDone,
  onCancel,
}: {
  action: (prev: ActionState, fd: FormData) => Promise<ActionState>;
  initial: ProjectValues;
  events: { id: string; title: string }[];
  submitLabel: string;
  onDone?: () => void;
  /** Shown as a Cancel button (edit mode), to leave without saving. */
  onCancel?: () => void;
}) {
  // The add form and an edit form can be on the page at once, so field ids need a per-form prefix.
  const uid = useId();
  const id = (field: string) => `${uid}-${field}`;
  // Remounting via key clears the fields after a successful save; errors keep what the member typed.
  const [formKey, setFormKey] = useState(0);
  const [state, formAction, pending] = useActionState(async (prev: ActionState, fd: FormData) => {
    const res = await action(prev, fd);
    if (res?.ok) {
      onDone?.();
      setFormKey((k) => k + 1);
    }
    return res;
  }, null);
  const err = (k: string) => state?.fieldErrors?.[k];

  return (
    <form
      key={formKey}
      // onSubmit, not action=: React resets uncontrolled fields after a form action, which would wipe them on a validation error.
      onSubmit={(e) => {
        e.preventDefault();
        const fd = new FormData(e.currentTarget);
        startTransition(() => formAction(fd));
      }}
      className="space-y-4"
      noValidate
    >
      <div className="grid gap-4 sm:grid-cols-2">
        <Field label="Name *" htmlFor={id("title")} error={err("title")}>
          <input id={id("title")} name="title" defaultValue={initial.title} required maxLength={80} className={inputCls} aria-invalid={Boolean(err("title"))} />
        </Field>
        <Field label="Built at" htmlFor={id("event")} hint="Optional: the hackathon or study jam it came from" error={err("eventId")}>
          <select id={id("event")} name="eventId" defaultValue={initial.eventId} className={inputCls}>
            <option value="">Not at an event</option>
            {events.map((e) => (
              <option key={e.id} value={e.id}>
                {e.title}
              </option>
            ))}
          </select>
        </Field>
      </div>
      <Field label="What it does *" htmlFor={id("summary")} hint="One or two sentences, up to 280 characters" error={err("summary")}>
        <textarea id={id("summary")} name="summary" defaultValue={initial.summary} rows={3} maxLength={280} className={cn(inputCls, "py-2")} aria-invalid={Boolean(err("summary"))} />
      </Field>
      <div className="grid gap-4 sm:grid-cols-2">
        <Field label="Code" htmlFor={id("repo")} error={err("repoUrl")}>
          <input id={id("repo")} name="repoUrl" type="url" defaultValue={initial.repoUrl} placeholder="https://github.com/…" className={inputCls} aria-invalid={Boolean(err("repoUrl"))} />
        </Field>
        <Field label="Live demo" htmlFor={id("demo")} error={err("demoUrl")}>
          <input id={id("demo")} name="demoUrl" type="url" defaultValue={initial.demoUrl} placeholder="https://…" className={inputCls} aria-invalid={Boolean(err("demoUrl"))} />
        </Field>
      </div>
      <Field label="Built with" htmlFor={id("tech")} hint="Comma-separated, up to 8. e.g. Flutter, Firebase" error={err("tech")}>
        <input id={id("tech")} name="tech" defaultValue={initial.tech} maxLength={260} className={inputCls} aria-invalid={Boolean(err("tech"))} />
      </Field>
      <label className="flex cursor-pointer items-start gap-3 rounded-2xl bg-off-white p-4">
        <input type="checkbox" name="isPublished" defaultChecked={initial.isPublished} className="mt-1 size-5 accent-ink" />
        <span>
          <span className="block font-medium">Show it in the public showcase</span>
          <span className="block text-sm text-ink-muted">Anyone can see the project and your name. Untick to keep it to yourself for now.</span>
        </span>
      </label>
      <div className="flex flex-wrap items-center gap-3">
        <button type="submit" disabled={pending} className="press inline-flex min-h-11 items-center rounded-full border-2 border-ink bg-ink px-6 font-medium text-white disabled:opacity-50">
          {pending ? "Saving…" : submitLabel}
        </button>
        {onCancel && (
          <button type="button" onClick={onCancel} disabled={pending} className="press inline-flex min-h-11 items-center rounded-full border-2 border-ink bg-white px-6 font-medium disabled:opacity-50 [--press:var(--color-ink)]">
            Cancel
          </button>
        )}
        <p role="status" aria-live="polite" className={cn("font-medium", state?.ok ? "text-g-green-text" : "text-g-red-text")}>
          {state?.message}
        </p>
      </div>
    </form>
  );
}

function Field({ label, hint, error, htmlFor, children }: { label: string; hint?: string; error?: string; htmlFor: string; children: React.ReactNode }) {
  return (
    <div>
      <label htmlFor={htmlFor} className="text-sm font-medium">
        {label}
      </label>
      <div className="mt-1">{children}</div>
      {hint && <p className="mt-1 text-xs text-ink-muted">{hint}</p>}
      {error && <p className="mt-1 text-sm font-medium text-g-red-text">{error}</p>}
    </div>
  );
}
