import Link from "next/link";
import { Suspense } from "react";
import { db } from "@gdg/core/lib/db";
import { listTasksForParticipant } from "@gdg/core/modules/hub";
import { cn } from "@gdg/ui/ui/cn";
import { KIND_LABEL, TaskBadge, taskBucket, type TaskBucket } from "@/components/hub/task-status";
import { relative, shortWhen } from "@/lib/hub-format";
import { requireHubPart } from "@/lib/hub";

export default function TasksPage(props: PageProps<"/e/[slug]/tasks">) {
  return (
    <Suspense fallback={<div aria-busy="true" className="skeleton h-96 rounded-[var(--radius-card)]" />}>
      <Tasks params={props.params} />
    </Suspense>
  );
}

const GROUPS: { key: TaskBucket[]; title: string; empty?: string }[] = [
  { key: ["changes", "todo"], title: "To do", empty: "Nothing to do right now. New tasks appear here when they open." },
  { key: ["review"], title: "Waiting for review" },
  { key: ["done"], title: "Accepted" },
  { key: ["closed"], title: "Closed" },
];

async function Tasks({ params }: Pick<PageProps<"/e/[slug]/tasks">, "params">) {
  const { slug } = await params;
  const { event, user } = await requireHubPart(slug, "tasks");
  const now = new Date();
  const tasks = await listTasksForParticipant(db, event.id, user.id, now);
  const earned = tasks.reduce((n, t) => n + (t.submission?.awarded ?? 0), 0);
  const possible = tasks.reduce((n, t) => n + t.points, 0);

  return (
    <div className="space-y-8">
      <div className="flex flex-wrap items-end gap-4">
        <div className="flex-1">
          <h2 className="text-2xl font-medium">Tasks</h2>
          <p className="mt-1 text-ink-muted">Submit before the deadline. An organiser reviews each one and may ask for changes.</p>
        </div>
        {possible > 0 && (
          <div className="w-full max-w-xs">
            <p className="font-mono text-sm tabular-nums">
              {earned} / {possible} task points
            </p>
            <div className="mt-1 h-3 overflow-hidden rounded-full border-2 border-ink bg-white" role="progressbar" aria-valuemin={0} aria-valuemax={possible} aria-valuenow={earned} aria-label="Task points earned">
              <div className="h-full bg-g-green" style={{ width: `${Math.round((earned / possible) * 100)}%` }} />
            </div>
          </div>
        )}
      </div>
      {GROUPS.map((g) => {
        const list = tasks.filter((t) => g.key.includes(taskBucket(t, now)));
        if (!list.length && !g.empty) return null;
        return (
          <section key={g.title} aria-labelledby={`g-${g.title}`}>
            <h3 id={`g-${g.title}`} className="font-mono text-sm uppercase text-ink-muted">
              {g.title} · {list.length}
            </h3>
            {list.length === 0 ? (
              <p className="mt-2 rounded-[var(--radius-tile)] border-2 border-dashed border-ink p-5 text-ink-muted">{g.empty}</p>
            ) : (
              <ul className="stagger mt-2 grid gap-3 md:grid-cols-2">
                {list.map((t) => {
                  const b = taskBucket(t, now);
                  const urgent = t.dueAt && b !== "done" && b !== "closed" ? t.dueAt.getTime() - now.getTime() : null;
                  return (
                    <li key={t.id}>
                      <Link
                        href={`/e/${slug}/tasks/${t.id}`}
                        className="flex h-full flex-col rounded-[var(--radius-tile)] border-2 border-ink bg-white p-5 transition-[translate,box-shadow] hover:-translate-y-1 hover:shadow-hard"
                      >
                        <div className="flex flex-wrap items-center gap-2">
                          <TaskBadge bucket={b} />
                          <span className="font-mono text-xs uppercase text-ink-muted">{KIND_LABEL[t.kind] ?? "Task"}</span>
                        </div>
                        <p className="mt-2 text-lg font-medium">{t.title}</p>
                        {t.projectRepo && <p className="font-mono text-xs text-ink-muted">{t.projectRepo}</p>}
                        <div className="mt-auto flex flex-wrap items-center gap-2 pt-3 text-sm">
                          <span className="rounded-full border-2 border-ink bg-g-yellow-pastel px-2.5 py-0.5 font-mono font-bold tabular-nums">
                            {b === "done" ? `+${t.submission?.awarded ?? 0}` : t.points} pts
                          </span>
                          {t.dueAt && (
                            <span
                              className={cn(
                                "rounded-full border-2 border-ink px-2.5 py-0.5 font-mono text-xs",
                                urgent !== null && urgent < 3 * 3_600_000 ? "bg-g-red text-white" : urgent !== null && urgent < 86_400_000 ? "bg-g-yellow" : "bg-white",
                              )}
                            >
                              {urgent !== null ? `Due ${relative(t.dueAt, now)}` : `Due ${shortWhen(t.dueAt, event.timezone)}`}
                            </span>
                          )}
                        </div>
                      </Link>
                    </li>
                  );
                })}
              </ul>
            )}
          </section>
        );
      })}
    </div>
  );
}
