import Link from "next/link";
import { notFound } from "next/navigation";
import { Suspense } from "react";
import { db } from "@gdg/core/lib/db";
import { listTasksForParticipant, submitTaskAction } from "@gdg/core/modules/hub";
import { SubmitForm } from "@/components/hub/submit-form";
import { KIND_LABEL, TaskBadge, taskBucket } from "@/components/hub/task-status";
import { relative, shortWhen } from "@/lib/hub-format";
import { requireHubPart } from "@/lib/hub";

export default function TaskPage(props: PageProps<"/e/[slug]/tasks/[id]">) {
  return (
    <Suspense fallback={<div aria-busy="true" className="skeleton h-96 rounded-[var(--radius-card)]" />}>
      <Task params={props.params} />
    </Suspense>
  );
}

async function Task({ params }: Pick<PageProps<"/e/[slug]/tasks/[id]">, "params">) {
  const { slug, id } = await params;
  const { event, user, access } = await requireHubPart(slug, "tasks");
  const now = new Date();
  const t = (await listTasksForParticipant(db, event.id, user.id, now)).find((x) => x.id === id);
  if (!t) notFound();
  const b = taskBucket(t, now);
  const s = t.submission;
  const canSubmit = access.kind !== "none" && access.registrationId !== null && (b === "todo" || b === "changes" || b === "rejected" || b === "review");
  const attemptsLeft = t.maxAttempts - (s?.attempts ?? 0);

  return (
    <div className="space-y-6">
      <Link href={`/e/${slug}/tasks`} className="inline-flex min-h-8 items-center gap-1 text-sm font-medium underline underline-offset-4">
        <span aria-hidden>←</span> All tasks
      </Link>
      <div className="grid gap-6 lg:grid-cols-[1fr_22rem]">
        <article className="rounded-[var(--radius-card)] border-2 border-ink bg-white p-6 shadow-hard sm:p-8">
          <div className="flex flex-wrap items-center gap-2">
            <TaskBadge bucket={b} />
            <span className="font-mono text-xs uppercase text-ink-muted">{KIND_LABEL[t.kind] ?? "Task"}</span>
          </div>
          <h2 className="mt-3 text-3xl font-medium">{t.title}</h2>
          {t.projectRepo && (
            <p className="mt-1 font-mono text-sm">
              Project:{" "}
              <a href={`https://github.com/${t.projectRepo}`} target="_blank" rel="noreferrer" className="underline underline-offset-4">
                {t.projectRepo}
              </a>
            </p>
          )}
          <div className="mt-5 leading-relaxed whitespace-pre-line">{t.bodyMd || "No extra instructions."}</div>
        </article>
        <aside className="space-y-4">
          <dl className="grid grid-cols-2 gap-3">
            <div className="rounded-[var(--radius-tile)] border-2 border-ink bg-g-yellow-pastel p-4">
              <dt className="font-mono text-xs uppercase">Points</dt>
              <dd className="text-3xl font-medium tabular-nums">{t.points}</dd>
            </div>
            <div className="rounded-[var(--radius-tile)] border-2 border-ink bg-white p-4">
              <dt className="font-mono text-xs uppercase">Deadline</dt>
              <dd className="text-sm font-medium">{t.dueAt ? <>{shortWhen(t.dueAt, event.timezone)}<span className="block text-ink-muted">{relative(t.dueAt, now)}</span></> : "None"}</dd>
            </div>
          </dl>
          {s && (
            <div className="rounded-[var(--radius-tile)] border-2 border-ink bg-white p-4">
              <p className="font-mono text-xs uppercase text-ink-muted">Your submission · attempt {s.attempts} of {t.maxAttempts}</p>
              {s.url && (
                <a href={s.url} target="_blank" rel="noreferrer" className="mt-2 block font-mono text-sm break-all text-g-blue-text underline underline-offset-4">
                  {s.url}
                </a>
              )}
              {s.text && <p className="mt-2 line-clamp-6 text-sm whitespace-pre-line">{s.text}</p>}
              {s.reviewNote && (
                <p className="mt-3 rounded-lg border-2 border-ink bg-g-blue-pastel p-3 text-sm">
                  <span className="font-medium">Organiser&apos;s note:</span> {s.reviewNote}
                </p>
              )}
              {s.status === "accepted" && <p className="mt-3 font-medium text-g-green-text">Accepted: +{s.awarded} points 🎉</p>}
            </div>
          )}
          {canSubmit ? (
            <div className="rounded-[var(--radius-tile)] border-2 border-ink bg-g-green-pastel/60 p-4">
              <h3 className="font-medium">{s ? "Update your submission" : "Submit"}</h3>
              <p className="mb-3 text-sm text-ink-muted">
                {attemptsLeft} attempt{attemptsLeft === 1 ? "" : "s"} left.{t.verify === "github_pr" ? " The link must be a GitHub pull request." : ""}
              </p>
              <SubmitForm
                submit={submitTaskAction.bind(null, slug, t.id)}
                acceptsLink={t.accepts.includes("link")}
                acceptsText={t.accepts.includes("text")}
                pr={t.verify === "github_pr" ? (t.projectRepo ?? "") : null}
                defaults={{ url: s?.url ?? "", text: s?.text ?? "" }}
                label={s ? "Resubmit" : "Submit"}
              />
            </div>
          ) : access.kind !== "none" && access.registrationId === null ? (
            <p className="rounded-[var(--radius-tile)] border-2 border-dashed border-ink p-4 text-sm text-ink-muted">You&apos;re on the team, so you can&apos;t submit. Review submissions under Organise.</p>
          ) : b === "closed" && !s ? (
            <p className="rounded-[var(--radius-tile)] border-2 border-dashed border-ink p-4 text-sm text-ink-muted">This task has closed.</p>
          ) : null}
        </aside>
      </div>
    </div>
  );
}
