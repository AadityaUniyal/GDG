"use client";

import { startTransition, useOptimistic, useState } from "react";
import type { EngagementActionState } from "@gdg/core/modules/engagement";
import { cn } from "@gdg/ui/ui/cn";

type Week = { id: string; title: string; when: string; done: boolean; unlocked: boolean };

/** Tick off study-jam weeks. Optimistic, so it feels instant; a failure rolls back and says why. */
export function StudyJamTracker({ weeks, toggle }: { weeks: Week[]; toggle: (sessionId: string, done: boolean) => Promise<EngagementActionState> }) {
  const [shown, flip] = useOptimistic(weeks, (list, change: { id: string; done: boolean }) =>
    list.map((w) => (w.id === change.id ? { ...w, done: change.done } : w)),
  );
  const [error, setError] = useState<string | null>(null);
  const done = shown.filter((w) => w.done).length;
  const pct = Math.round((done / shown.length) * 100);

  return (
    <div>
      <div className="flex items-baseline justify-between text-sm">
        <span className="font-medium">
          {done} of {shown.length} done
        </span>
        <span className="font-mono text-ink-muted">{pct}%</span>
      </div>
      <div className="mt-2 h-3 overflow-hidden rounded-full border-2 border-ink bg-white" role="progressbar" aria-valuenow={done} aria-valuemin={0} aria-valuemax={shown.length} aria-label="Study jam progress">
        <div className="h-full bg-g-green transition-[width] duration-500" style={{ width: `${pct}%` }} />
      </div>
      <ol className="mt-4 space-y-2">
        {shown.map((w, i) => (
          <li key={w.id}>
            {/* Locked weeks are dimmed by background and border, not opacity, so their text keeps ≥ 4.5:1 contrast. */}
            <label className={cn("flex items-start gap-3 rounded-xl border-2 p-3", w.unlocked ? "cursor-pointer border-ink/15 hover:border-ink/40" : "border-dashed border-ink/20 bg-off-white")}>
              <input
                type="checkbox"
                checked={w.done}
                disabled={!w.unlocked}
                onChange={(e) => {
                  const next = e.target.checked;
                  setError(null);
                  startTransition(async () => {
                    flip({ id: w.id, done: next });
                    const res = await toggle(w.id, next);
                    if (res && !res.ok) setError(res.message);
                  });
                }}
                className="mt-1 size-5 accent-ink"
              />
              <span>
                <span className={cn("block font-medium", w.done && "line-through decoration-2")}>
                  {/^week\s*\d+/i.test(w.title) ? w.title : `Week ${i + 1}: ${w.title}`}
                </span>
                <span className="block font-mono text-xs text-ink-muted">{w.unlocked ? w.when : `Opens ${w.when}`}</span>
              </span>
            </label>
          </li>
        ))}
      </ol>
      <p role="status" aria-live="polite" className="mt-2 text-sm text-g-red-text">{error}</p>
    </div>
  );
}
