"use client";

import { useActionState, useEffect, useRef } from "react";
import type { ActionState } from "@gdg/core/lib/action-state";
import { cn } from "@gdg/ui/ui/cn";

export function NewTaskForm({
  action,
  assignees,
  events,
}: {
  action: (prev: ActionState, fd: FormData) => Promise<ActionState>;
  assignees: { id: string; name: string }[];
  events: { id: string; title: string }[];
}) {
  const [state, formAction, pending] = useActionState(action, null);
  const form = useRef<HTMLFormElement>(null);
  useEffect(() => {
    if (state?.ok) form.current?.reset();
  }, [state]);
  const field = "min-h-10 w-full rounded-lg border border-ink/20 bg-white px-3 text-sm";

  return (
    <details className="console-card rounded-2xl border border-ink/10 bg-white p-4 open:pb-5">
      <summary className="cursor-pointer font-medium">+ New task</summary>
      <form ref={form} action={formAction} className="mt-4 grid gap-3 md:grid-cols-6" noValidate>
        <div className="md:col-span-3">
          <label htmlFor="t-title" className="text-xs font-medium text-ink-muted">What needs doing</label>
          <input id="t-title" name="title" required maxLength={140} className={cn(field, "mt-1")} aria-invalid={Boolean(state?.fieldErrors?.title)} />
          {state?.fieldErrors?.title && <p className="mt-1 text-xs text-g-red-text">{state.fieldErrors.title}</p>}
        </div>
        <div>
          <label htmlFor="t-pri" className="text-xs font-medium text-ink-muted">Priority</label>
          <select id="t-pri" name="priority" defaultValue="2" className={cn(field, "mt-1")}>
            <option value="1">High</option>
            <option value="2">Normal</option>
            <option value="3">Low</option>
          </select>
        </div>
        <div className="md:col-span-2">
          <label htmlFor="t-due" className="text-xs font-medium text-ink-muted">Due (optional)</label>
          <input id="t-due" name="dueAt" type="datetime-local" className={cn(field, "mt-1")} />
        </div>
        <div className="md:col-span-2">
          <label htmlFor="t-who" className="text-xs font-medium text-ink-muted">Assignee</label>
          <select id="t-who" name="assigneeId" defaultValue="" className={cn(field, "mt-1")}>
            <option value="">Unassigned (anyone can pick it up)</option>
            {assignees.map((a) => (
              <option key={a.id} value={a.id}>{a.name}</option>
            ))}
          </select>
        </div>
        <div className="md:col-span-2">
          <label htmlFor="t-evt" className="text-xs font-medium text-ink-muted">For event</label>
          <select id="t-evt" name="eventId" defaultValue="" className={cn(field, "mt-1")}>
            <option value="">None</option>
            {events.map((e) => (
              <option key={e.id} value={e.id}>{e.title}</option>
            ))}
          </select>
        </div>
        <div className="md:col-span-2">
          <label htmlFor="t-notes" className="text-xs font-medium text-ink-muted">Notes</label>
          <input id="t-notes" name="notes" maxLength={1000} className={cn(field, "mt-1")} />
        </div>
        <div className="flex items-center gap-3 md:col-span-6">
          <button type="submit" disabled={pending} className="min-h-10 rounded-lg bg-ink px-4 text-sm font-medium text-white disabled:opacity-50">
            {pending ? "Adding…" : "Add task"}
          </button>
          <p role="status" aria-live="polite" className={cn("text-sm font-medium", state?.ok ? "text-g-green-text" : "text-g-red-text")}>
            {state?.message}
          </p>
        </div>
      </form>
    </details>
  );
}
