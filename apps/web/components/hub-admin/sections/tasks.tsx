import Link from "next/link";
import { CHALLENGE_KINDS } from "@gdg/core/db/schema";
import { db } from "@gdg/core/lib/db";
import { toZonedInput } from "@gdg/core/lib/time";
import { listProjects, listTasksForStaff, removeTaskAction, saveTaskAction, setTaskOpenAction, type HubProject, type StaffTask } from "@gdg/core/modules/hub";
import { shortWhen } from "@/lib/hub-format";
import { ActionButton, ActionForm } from "../kit";
import { field, hint, label, panel, toggle } from "../styles";
import type { HubEvent } from "../manager";

const KIND_LABEL: Record<string, string> = { report: "Assignment", contribution: "Contribution", quest: "Quick quest", showcase: "Showcase" };

function TaskFields({ id, t, projects, tz }: { id: string; t?: StaffTask; projects: HubProject[]; tz: string }) {
  const publishDefault = t ? (t.opensAt ? "at" : "draft") : "draft";
  return (
    <>
      <div className="grid gap-3 sm:grid-cols-[1fr_8rem_11rem]">
        <div>
          <label htmlFor={`${id}-title`} className={label}>Title</label>
          <input id={`${id}-title`} name="title" required minLength={3} maxLength={120} defaultValue={t?.title} className={field} placeholder="Assignment 1: investigate a project" />
        </div>
        <div>
          <label htmlFor={`${id}-pts`} className={label}>Points</label>
          <input id={`${id}-pts`} name="points" type="number" required min={0} max={10000} defaultValue={t?.points ?? 100} className={field} />
        </div>
        <div>
          <label htmlFor={`${id}-kind`} className={label}>Kind</label>
          <select id={`${id}-kind`} name="kind" defaultValue={t?.kind ?? "report"} className={field}>
            {CHALLENGE_KINDS.map((k) => (
              <option key={k} value={k}>{KIND_LABEL[k]}</option>
            ))}
          </select>
        </div>
      </div>
      <div>
        <label htmlFor={`${id}-body`} className={label}>Instructions</label>
        <textarea id={`${id}-body`} name="bodyMd" rows={5} maxLength={20000} defaultValue={t?.bodyMd} className={field} placeholder={"What to do, what to submit, how it's judged."} />
      </div>
      <div className="grid gap-3 sm:grid-cols-3">
        <div>
          <label htmlFor={`${id}-pub`} className={label}>Visibility</label>
          <select id={`${id}-pub`} name="publish" defaultValue={publishDefault} className={field}>
            <option value="draft">Draft (hidden)</option>
            <option value="now">Publish now</option>
            <option value="at">Opens at…</option>
          </select>
        </div>
        <div>
          <label htmlFor={`${id}-open`} className={label}>Opens at <span className="font-normal text-ink-muted">(IST)</span></label>
          <input id={`${id}-open`} name="opensAt" type="datetime-local" defaultValue={toZonedInput(t?.opensAt ?? null, tz)} className={field} />
          <p className={hint}>Used with &quot;Opens at…&quot;.</p>
        </div>
        <div>
          <label htmlFor={`${id}-due`} className={label}>Deadline <span className="font-normal text-ink-muted">(IST, optional)</span></label>
          <input id={`${id}-due`} name="dueAt" type="datetime-local" defaultValue={toZonedInput(t?.dueAt ?? null, tz)} className={field} />
        </div>
      </div>
      <div className="grid gap-3 sm:grid-cols-2">
        <div>
          <label htmlFor={`${id}-proj`} className={label}>Project <span className="font-normal text-ink-muted">(optional)</span></label>
          <select id={`${id}-proj`} name="projectId" defaultValue={t?.projectId ?? ""} className={field}>
            <option value="">Any / not a code task</option>
            {projects.map((p) => (
              <option key={p.id} value={p.id}>{p.repo}</option>
            ))}
          </select>
        </div>
        <div>
          <label htmlFor={`${id}-att`} className={label}>Attempts allowed</label>
          <input id={`${id}-att`} name="maxAttempts" type="number" min={1} max={20} defaultValue={t?.maxAttempts ?? 3} className={field} />
        </div>
      </div>
      <fieldset className="grid gap-2 sm:grid-cols-2">
        <legend className={`${label} mb-1`}>Answers and checks</legend>
        <label className={toggle}>
          <input type="checkbox" name="acceptsLink" defaultChecked={t ? t.accepts.includes("link") : true} className="mt-0.5 size-5 shrink-0 accent-ink" />
          <span>A link (repo, doc, pull request)</span>
        </label>
        <label className={toggle}>
          <input type="checkbox" name="acceptsText" defaultChecked={t ? t.accepts.includes("text") : false} className="mt-0.5 size-5 shrink-0 accent-ink" />
          <span>A written answer</span>
        </label>
        <label className={toggle}>
          <input type="checkbox" name="verifyPr" defaultChecked={t?.verify === "github_pr"} className="mt-0.5 size-5 shrink-0 accent-ink" />
          <span>
            Must be a GitHub pull request
            <span className="block font-normal text-ink-muted">On the chosen project, if one is set.</span>
          </span>
        </label>
        <label className={toggle}>
          <input type="checkbox" name="autoAccept" defaultChecked={t?.autoAccept} className="mt-0.5 size-5 shrink-0 accent-ink" />
          <span>
            Accept without review
            <span className="block font-normal text-ink-muted">Points straight away (for quick quests).</span>
          </span>
        </label>
      </fieldset>
    </>
  );
}

export async function TasksSection({ event, enabled }: { event: HubEvent; enabled: boolean }) {
  const [tasks, projects] = await Promise.all([listTasksForStaff(db, event.id), listProjects(db, event.id)]);
  const now = new Date();
  return (
    <div className="space-y-6">
      <div>
        <h2 className="text-xl font-medium">Tasks</h2>
        <p className="mt-1 text-ink-muted">Assignments and quests with points. Participants submit in the hub; you review them under Review.</p>
        {!enabled && <p className="mt-3 rounded-xl border-2 border-ink bg-g-yellow-pastel p-3 text-sm">Tasks are switched off for this event (Details page › &quot;Tasks and submissions&quot;).</p>}
      </div>
      {tasks.length > 0 && (
        <ol className="space-y-3">
          {tasks.map((t) => {
            const state = !t.opensAt ? "Draft" : t.opensAt > now ? `Opens ${shortWhen(t.opensAt, event.timezone)}` : t.dueAt && t.dueAt <= now ? "Closed" : "Open";
            return (
              <li key={t.id} className={panel}>
                <div className="flex flex-wrap items-start gap-3">
                  <div className="min-w-0 flex-1">
                    <p className="font-mono text-xs uppercase text-ink-muted">
                      {KIND_LABEL[t.kind]} · {t.points} pts · {state}
                      {t.dueAt ? ` · due ${shortWhen(t.dueAt, event.timezone)}` : ""}
                    </p>
                    <p className="text-lg font-medium">{t.title}</p>
                    <p className="mt-1 text-sm">
                      {t.total} submitted · {t.accepted} accepted ·{" "}
                      {t.pending > 0 ? (
                        <Link href="?s=review" className="font-medium text-g-red-text underline underline-offset-4">{t.pending} waiting for review</Link>
                      ) : (
                        "none waiting"
                      )}
                    </p>
                  </div>
                  <div className="flex flex-wrap gap-1">
                    {t.opensAt ? (
                      <ActionButton action={setTaskOpenAction.bind(null, event.id, t.id, false)} confirm="Hide this task from participants? Their submissions are kept.">Hide</ActionButton>
                    ) : (
                      <ActionButton action={setTaskOpenAction.bind(null, event.id, t.id, true)} tone="go">Publish now</ActionButton>
                    )}
                    <ActionButton
                      action={removeTaskAction.bind(null, event.id, t.id)}
                      confirm={`Delete "${t.title}"? ${t.total ? `Its ${t.total} submissions and their points go too.` : ""}`}
                      tone="danger"
                    >
                      Delete
                    </ActionButton>
                  </div>
                </div>
                <details className="mt-3 border-t-2 border-dashed border-ink/20 pt-3">
                  <summary className="cursor-pointer text-sm font-medium">Edit</summary>
                  <ActionForm action={saveTaskAction.bind(null, event.id, t.id)} submit="Save task" className="mt-3">
                    <TaskFields id={`t-${t.id}`} t={t} projects={projects} tz={event.timezone} />
                  </ActionForm>
                </details>
              </li>
            );
          })}
        </ol>
      )}
      <ActionForm action={saveTaskAction.bind(null, event.id, null)} submit="Add task" className={panel} variant="pop">
        <h3 className="font-medium">New task</h3>
        <TaskFields id="t-new" projects={projects} tz={event.timezone} />
      </ActionForm>
    </div>
  );
}
