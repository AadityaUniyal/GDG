import Link from "next/link";
import { Suspense, type CSSProperties } from "react";
import { db } from "@gdg/core/lib/db";
import { listTasksForParticipant } from "@gdg/core/modules/hub";
import { cn } from "@gdg/ui/ui/cn";
import { HubIcon } from "@/components/hub/icons";
import { Pixel } from "@/components/hub/pixel";
import { KIND_LABEL, TaskStateRow, taskBucket, taskLook, type TaskBucket } from "@/components/hub/task-status";
import { relative, shortWhen } from "@/lib/hub-format";
import { requireHubPart } from "@/lib/hub";

export default function TasksPage(props: PageProps<"/e/[slug]/tasks">) {
  return (
    <Suspense fallback={<div aria-busy="true" className="skeleton h-96 rounded-[var(--radius-card)]" />}>
      <Tasks params={props.params} />
    </Suspense>
  );
}

const GROUPS: { key: TaskBucket[]; title: string; empty?: boolean }[] = [
  { key: ["changes", "rejected", "todo"], title: "To do", empty: true },
  { key: ["review"], title: "Waiting for review" },
  { key: ["done"], title: "Accepted" },
  { key: ["closed"], title: "Closed" },
];

const HOUR = 3_600_000;

async function Tasks({ params }: Pick<PageProps<"/e/[slug]/tasks">, "params">) {
  const { slug } = await params;
  const { event, user, theme } = await requireHubPart(slug, "tasks");
  const now = new Date();
  const tasks = await listTasksForParticipant(db, event.id, user.id, now);
  const earned = tasks.reduce((n, t) => n + (t.submission?.awarded ?? 0), 0);
  const possible = tasks.reduce((n, t) => n + t.points, 0);
  const number = new Map(tasks.map((t, i) => [t.id, i + 1]));
  const git = theme.skin === "git";

  return (
    <div className="space-y-8">
      <section className="flex flex-wrap items-end gap-4 rounded-[var(--radius-card)] border-2 border-ink bg-white p-5 shadow-hard md:p-6">
        <div className="min-w-0 flex-1">
          <h2 className="text-3xl font-bold tracking-tight">Tasks</h2>
          <p className="mt-1 text-ink-muted">Submit before the deadline. An organiser reviews each one and may ask for changes.</p>
        </div>
        {possible > 0 && (
          <div className="w-full max-w-xs">
            <p className="flex items-baseline justify-between text-sm">
              <span className="font-medium">Task points</span>
              <span className="font-bold tabular-nums">
                {earned} <span className="font-normal text-ink-muted">/ {possible}</span>
              </span>
            </p>
            <div className="mt-1 h-3 overflow-hidden rounded-full border-2 border-ink bg-off-white" role="progressbar" aria-valuemin={0} aria-valuemax={possible} aria-valuenow={earned} aria-label="Task points earned">
              <div className="hub-bar h-full bg-g-green" style={{ width: `${Math.round((earned / possible) * 100)}%` }} />
            </div>
          </div>
        )}
      </section>

      {GROUPS.map((g) => {
        const list = tasks.filter((t) => g.key.includes(taskBucket(t, now)));
        if (!list.length && !g.empty) return null;
        return (
          <section key={g.title} aria-labelledby={`g-${g.title}`}>
            <h3 id={`g-${g.title}`} className="flex items-center gap-2 text-lg font-bold">
              {g.title}
              <span className="rounded-full border-2 border-ink bg-white px-2 text-xs tabular-nums">{list.length}</span>
            </h3>
            {list.length === 0 ? (
              <div className="mt-3 rounded-[var(--radius-card)] border-2 border-dashed border-ink bg-white p-5">
                <div className="flex items-center gap-4">
                  <Pixel mood="sleepy" pose="head" size={52} className="hub-nap shrink-0" />
                  <div>
                    <p className="font-semibold">No open tasks</p>
                    <p className="text-sm text-ink-muted">New tasks appear here when they open.</p>
                  </div>
                </div>
                {git && (
                  <pre className="mt-4 overflow-x-auto rounded-xl bg-ink px-4 py-3 font-mono text-xs leading-relaxed text-g-green-pastel">
                    <span className="text-g-green">$</span> git log --tasks{"\n"}
                    <span className="text-white/70">nothing here yet: new tasks unlock after each session</span>
                  </pre>
                )}
              </div>
            ) : (
              <ul className="mt-3 grid gap-5 md:grid-cols-2">
                {list.map((t, i) => (
                  <TaskCard key={t.id} t={t} n={number.get(t.id)!} i={i} slug={slug} now={now} timezone={event.timezone} />
                ))}
              </ul>
            )}
          </section>
        );
      })}
    </div>
  );
}

function TaskCard({ t, n, i, slug, now, timezone }: { t: Awaited<ReturnType<typeof listTasksForParticipant>>[number]; n: number; i: number; slug: string; now: Date; timezone: string }) {
  const b = taskBucket(t, now);
  const look = taskLook(b);
  const live = b !== "done" && b !== "closed";
  const left = t.dueAt && live ? t.dueAt.getTime() - now.getTime() : null;
  const tone = left === null ? null : left < 3 * HOUR ? "red" : left < 24 * HOUR ? "yellow" : "green";
  const span = t.opensAt && t.dueAt ? t.dueAt.getTime() - t.opensAt.getTime() : 0;
  const used = live && span > 0 && t.opensAt ? Math.min(1, Math.max(0, (now.getTime() - t.opensAt.getTime()) / span)) : null;

  return (
    <li className="rise-in flex flex-col" style={{ "--d": `${Math.min(i, 8) * 40}ms` } as CSSProperties}>
      <span className={cn("w-fit rounded-t-lg border-2 border-b-0 border-ink px-3 py-1 text-xs font-bold tracking-wide uppercase", look.tab)}>Task #{n}</span>
      <Link
        href={`/e/${slug}/tasks/${t.id}`}
        className={cn("hub-lift flex flex-1 flex-col rounded-tr-[var(--radius-tile)] rounded-b-[var(--radius-tile)] border-2 border-ink bg-white p-5 hover:shadow-hard", b === "closed" && "bg-off-white")}
      >
        <p className={cn("flex items-start gap-2 text-lg font-bold leading-snug", b === "closed" && "text-ink-muted")}>
          <HubIcon name={b === "done" ? "check-square" : "play"} size={18} />
          <span className="min-w-0">{t.title}</span>
        </p>
        {t.projectRepo && <p className="mt-1 truncate font-mono text-xs text-ink-muted">{t.projectRepo}</p>}
        <div className="mt-3 flex flex-wrap items-center gap-2 text-xs font-medium">
          <span className="rounded-full border-2 border-ink bg-g-blue-pastel px-2.5 py-0.5">{KIND_LABEL[t.kind] ?? "Task"}</span>
          <span className="rounded-full border-2 border-ink bg-g-yellow-pastel px-2.5 py-0.5 font-bold tabular-nums">{b === "done" ? `+${t.submission?.awarded ?? 0}` : `+${t.points}`} pts</span>
        </div>
        {t.dueAt && (
          <p
            className={cn(
              "mt-3 flex items-center gap-1.5 text-sm font-medium",
              tone === "red" ? "text-g-red-text" : tone === "yellow" ? "text-g-yellow-text" : "text-ink-muted",
            )}
          >
            <HubIcon name="clock" size={14} />
            {left !== null ? `Due ${relative(t.dueAt, now)} · ${shortWhen(t.dueAt, timezone)}` : `Due ${shortWhen(t.dueAt, timezone)}`}
          </p>
        )}
        {used !== null && (
          <div className="mt-2">
            <div className="h-2.5 overflow-hidden rounded-full border-2 border-ink bg-off-white" role="img" aria-label={`${Math.round(used * 100)}% of the time used`}>
              <div
                className={cn("hub-bar h-full", tone === "red" ? "hub-stripe bg-g-red" : tone === "yellow" ? "bg-g-yellow" : "bg-g-green")}
                style={{ width: `${Math.max(4, used * 100)}%` }}
              />
            </div>
          </div>
        )}
        <div className="mt-auto pt-4">
          <TaskStateRow bucket={b} extra={b === "done" ? `+${t.submission?.awarded ?? 0}` : undefined} />
        </div>
      </Link>
    </li>
  );
}
