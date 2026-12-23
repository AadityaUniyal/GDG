"use client";

import { startTransition, useActionState, useOptimistic, useRef, useState } from "react";
import { Button } from "@gdg/ui/ui/button";
import type { EngagementActionState } from "@gdg/core/modules/engagement";

type Resource = { id: string; kind: string; title: string; url: string };

const KINDS = [
  ["slides", "Slides"],
  ["code", "Code"],
  ["recording", "Recording"],
  ["doc", "Doc"],
  ["link", "Link"],
] as const;

const input = "mt-1 w-full rounded-xl border-2 border-ink bg-white px-3 py-2";

/** Add and remove an event's resources. Actions arrive bound from the server page. */
export function ResourceManager({
  resources,
  add,
  remove,
}: {
  resources: Resource[];
  add: (prev: EngagementActionState, fd: FormData) => Promise<EngagementActionState>;
  remove: (resourceId: string) => Promise<EngagementActionState>;
}) {
  const [state, formAction, pending] = useActionState(add, null);
  const [shown, hide] = useOptimistic(resources, (list, id: string) => list.filter((r) => r.id !== id));
  const formRef = useRef<HTMLFormElement>(null);
  const [removeError, setRemoveError] = useState<string | null>(null);

  return (
    <div className="grid gap-6 lg:grid-cols-[1fr_22rem]">
      <div>
        {shown.length === 0 ? (
          <p className="rounded-[var(--radius-tile)] border-2 border-dashed border-ink p-5 text-ink-muted">
            No resources yet. Add slides, the code repo or a recording once you have them; they appear on the public event page.
          </p>
        ) : (
          <ul className="divide-y-2 divide-ink/10 console-card rounded-[var(--radius-tile)] border-2 border-ink bg-white">
            {shown.map((r) => (
              <li key={r.id} className="flex items-center gap-3 p-4">
                <span className="rounded-full border-2 border-ink px-2 py-0.5 font-mono text-xs uppercase">{r.kind}</span>
                <a href={r.url} target="_blank" rel="noopener noreferrer" className="min-w-0 flex-1 truncate font-medium underline-offset-4 hover:underline">
                  {r.title}
                </a>
                <button
                  type="button"
                  className="rounded-full px-3 py-1 text-sm text-g-red-text hover:bg-g-red-pastel"
                  onClick={() => {
                    if (!confirm(`Remove "${r.title}"? It disappears from the public event page.`)) return;
                    setRemoveError(null);
                    startTransition(async () => {
                      hide(r.id);
                      // On failure the optimistic hide rolls back, so say why the item came back.
                      const res = await remove(r.id).catch(() => ({ ok: false as const, message: "Couldn't remove it. Check your connection and try again." }));
                      if (res && !res.ok) setRemoveError(res.message);
                    });
                  }}
                >
                  Remove<span className="sr-only"> {r.title}</span>
                </button>
              </li>
            ))}
          </ul>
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
          startTransition(async () => {
            formAction(fd);
          });
        }}
        className="console-card space-y-3 rounded-[var(--radius-tile)] border-2 border-ink bg-white p-5"
      >
        <h3 className="font-medium">Add a resource</h3>
        <div>
          <label htmlFor="r-kind" className="text-sm font-medium">Kind</label>
          <select id="r-kind" name="kind" defaultValue="slides" className={input}>
            {KINDS.map(([v, l]) => (
              <option key={v} value={v}>{l}</option>
            ))}
          </select>
        </div>
        <div>
          <label htmlFor="r-title" className="text-sm font-medium">Title</label>
          <input id="r-title" name="title" required maxLength={120} placeholder="Workshop slides" className={input} />
        </div>
        <div>
          <label htmlFor="r-url" className="text-sm font-medium">Link</label>
          <input id="r-url" name="url" type="url" required placeholder="https://" className={input} />
        </div>
        <Button type="submit" disabled={pending}>{pending ? "Adding…" : "Add"}</Button>
        <p role="status" aria-live="polite" className={state?.ok === false ? "text-sm text-g-red-text" : "text-sm text-ink-muted"}>
          {state?.message}
        </p>
      </form>
    </div>
  );
}
