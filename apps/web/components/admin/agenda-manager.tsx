"use client";

import { startTransition, useActionState, useEffect, useOptimistic, useRef, useState } from "react";
import { Button } from "@gdg/ui/ui/button";
import type { EngagementActionState } from "@gdg/core/modules/engagement";

type Session = { id: string; title: string; room: string | null; when: string; speakers: string };

const input = "mt-1 w-full rounded-xl border-2 border-ink bg-white px-3 py-2";

/** Add and remove agenda sessions. Actions arrive bound from the server page (event id and timezone). */
export function AgendaManager({
  sessions,
  eventStart,
  eventEnd,
  add,
  remove,
}: {
  sessions: Session[];
  eventStart: string;
  eventEnd: string;
  add: (prev: EngagementActionState, fd: FormData) => Promise<EngagementActionState>;
  remove: (sessionId: string) => Promise<EngagementActionState>;
}) {
  const [state, formAction, pending] = useActionState(add, null);
  const [shown, hide] = useOptimistic(sessions, (list, id: string) => list.filter((s) => s.id !== id));
  const formRef = useRef<HTMLFormElement>(null);
  const [removeError, setRemoveError] = useState<string | null>(null);

  // Clear the form after a successful add so the next session starts fresh.
  useEffect(() => {
    if (state?.ok) formRef.current?.reset();
  }, [state]);

  return (
    <div className="grid gap-6 lg:grid-cols-[1fr_22rem]">
      <div>
        {shown.length === 0 ? (
          <p className="rounded-[var(--radius-tile)] border-2 border-dashed border-ink p-5 text-ink-muted">
            No sessions yet. Single-session events can skip this; for a workshop day or a hackathon, add each block so people know when to arrive.
          </p>
        ) : (
          <ol className="divide-y-2 divide-ink/10 console-card rounded-[var(--radius-tile)] border-2 border-ink bg-white">
            {shown.map((s) => (
              <li key={s.id} className="flex items-start gap-3 p-4">
                <div className="min-w-0 flex-1">
                  <p className="font-mono text-xs text-ink-muted">
                    {s.when}
                    {s.room ? ` · ${s.room}` : ""}
                  </p>
                  <p className="font-medium">{s.title}</p>
                  {s.speakers && <p className="text-sm text-ink-muted">{s.speakers}</p>}
                </div>
                <button
                  type="button"
                  className="rounded-full px-3 py-1 text-sm text-g-red-text hover:bg-g-red-pastel"
                  onClick={() => {
                    if (!confirm(`Remove the session "${s.title}" from the agenda?`)) return;
                    setRemoveError(null);
                    startTransition(async () => {
                      hide(s.id);
                      // On failure the optimistic hide rolls back, so say why the session came back.
                      const res = await remove(s.id).catch(() => ({ ok: false as const, message: "Couldn't remove it. Check your connection and try again." }));
                      if (res && !res.ok) setRemoveError(res.message);
                    });
                  }}
                >
                  Remove<span className="sr-only"> {s.title}</span>
                </button>
              </li>
            ))}
          </ol>
        )}
        <p role="status" aria-live="polite" className="mt-2 text-sm text-g-red-text">
          {removeError}
        </p>
      </div>

      <form
        ref={formRef}
        onSubmit={(e) => {
          e.preventDefault();
          const fd = new FormData(e.currentTarget);
          startTransition(() => formAction(fd));
        }}
        className="console-card space-y-3 rounded-[var(--radius-tile)] border-2 border-ink bg-white p-5"
      >
        <h3 className="font-medium">Add a session</h3>
        <div>
          <label htmlFor="s-title" className="text-sm font-medium">Title</label>
          <input id="s-title" name="title" required maxLength={120} placeholder="Intro to Firebase" className={input} />
        </div>
        <div className="grid grid-cols-2 gap-3">
          <div>
            <label htmlFor="s-start" className="text-sm font-medium">Starts</label>
            <input id="s-start" name="startsAt" type="datetime-local" required min={eventStart} max={eventEnd} defaultValue={eventStart} className={input} />
          </div>
          <div>
            <label htmlFor="s-end" className="text-sm font-medium">Ends</label>
            <input id="s-end" name="endsAt" type="datetime-local" required min={eventStart} max={eventEnd} className={input} />
          </div>
        </div>
        <div>
          <label htmlFor="s-room" className="text-sm font-medium">Room <span className="font-normal text-ink-muted">(optional)</span></label>
          <input id="s-room" name="room" maxLength={60} placeholder="Seminar hall 2" className={input} />
        </div>
        <div>
          <label htmlFor="s-speakers" className="text-sm font-medium">Speakers <span className="font-normal text-ink-muted">(optional)</span></label>
          <textarea
            id="s-speakers"
            name="speakers"
            rows={3}
            maxLength={800}
            placeholder={"One per line: Name | Title | Org"}
            aria-describedby="s-speakers-hint"
            className={input}
          />
          <p id="s-speakers-hint" className="mt-1 text-xs text-ink-muted">Title and org are optional. Up to 4 people.</p>
        </div>
        <div>
          <label htmlFor="s-desc" className="text-sm font-medium">Description <span className="font-normal text-ink-muted">(optional)</span></label>
          <textarea id="s-desc" name="description" rows={2} maxLength={500} className={input} />
        </div>
        <Button type="submit" disabled={pending}>{pending ? "Adding…" : "Add session"}</Button>
        <p role="status" aria-live="polite" className={state?.ok === false ? "text-sm text-g-red-text" : "text-sm text-ink-muted"}>
          {state?.message}
        </p>
      </form>
    </div>
  );
}
