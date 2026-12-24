import { PROJECT_DIFFICULTY } from "@gdg/core/db/schema";
import { db } from "@gdg/core/lib/db";
import {
  addProjectsAction,
  listProjects,
  moveProjectAction,
  refreshProjectAction,
  removeProjectAction,
  updateProjectAction,
} from "@gdg/core/modules/hub";
import { relative } from "@/lib/hub-format";
import { ActionButton, ActionForm } from "../kit";
import { field, hint, label, panel, toggle } from "../styles";
import type { HubEvent } from "../manager";

/** Paste repo links; each card shows what GitHub told us, with the organiser's own notes and setup steps. */
export async function ProjectsSection({ event, enabled }: { event: HubEvent; enabled: boolean }) {
  const projects = await listProjects(db, event.id);
  const now = new Date();
  return (
    <div className="space-y-6">
      <div>
        <h2 className="text-xl font-medium">Projects</h2>
        <p className="mt-1 text-ink-muted">
          Paste GitHub links in any form: repo URLs, issue links, clone URLs or owner/name. The hub reads each repo&apos;s description, language,
          contributor files and open beginner issues from GitHub, refreshes them every 6 hours, and hides archived repos automatically.
        </p>
        {!enabled && (
          <p className="mt-3 rounded-xl border-2 border-ink bg-g-yellow-pastel p-3 text-sm">
            The Projects tab is switched off for this event. Tick &quot;GitHub projects&quot; on the Details page to show it.
          </p>
        )}
      </div>

      <ActionForm action={addProjectsAction.bind(null, event.id)} submit="Add projects" pendingLabel="Reading GitHub…" className={panel} variant="pop">
        <div>
          <label htmlFor="p-repos" className={label}>GitHub links</label>
          <textarea id="p-repos" name="repos" rows={4} required className={`${field} font-mono text-sm`} placeholder={"https://github.com/owner/repo\nowner/another-repo"} />
          <p className={hint}>One per line (or separated by commas). Up to 50 per event.</p>
        </div>
        <div className="max-w-sm">
          <label htmlFor="p-label" className={label}>Beginner issue label</label>
          <input id="p-label" name="issueLabel" defaultValue="good first issue" maxLength={50} className={field} />
          <p className={hint}>The label to look for. You can change it per project later.</p>
        </div>
      </ActionForm>

      {projects.length === 0 ? (
        <p className="rounded-[var(--radius-tile)] border-2 border-dashed border-ink p-5 text-ink-muted">No projects yet.</p>
      ) : (
        <ol className="space-y-3">
          {projects.map((p, i) => {
            const g = p.github;
            return (
              <li key={p.id} className={`${panel} ${p.hidden || g?.archived ? "bg-off-white" : ""}`}>
                <div className="flex flex-wrap items-start gap-3">
                  <div className="min-w-0 flex-1">
                    <a href={`https://github.com/${p.repo}`} target="_blank" rel="noreferrer" className="font-mono font-medium break-all underline-offset-4 hover:underline">
                      {p.repo}
                    </a>
                    <p className="mt-1 text-sm text-ink-muted">{g?.description ?? (g ? "No description on GitHub." : "Waiting for GitHub…")}</p>
                    <div className="mt-2 flex flex-wrap gap-2 text-xs">
                      {g?.language && <span className="rounded-full border-2 border-ink px-2 py-0.5">{g.language}</span>}
                      {g && <span className="rounded-full border-2 border-ink bg-g-green-pastel px-2 py-0.5">{g.goodFirstIssues} &quot;{p.issueLabel}&quot;</span>}
                      {g && <span className="rounded-full border-2 border-ink px-2 py-0.5">★ {g.stars}</span>}
                      {p.difficulty && <span className="rounded-full border-2 border-ink bg-g-blue-pastel px-2 py-0.5">{p.difficulty}</span>}
                      {p.hidden && <span className="rounded-full border-2 border-ink bg-white px-2 py-0.5">Hidden</span>}
                      {g?.archived && <span className="rounded-full border-2 border-ink bg-g-red-pastel px-2 py-0.5">Archived on GitHub: hidden from participants</span>}
                    </div>
                    {g?.error && <p className="mt-2 text-sm text-g-red-text">Last refresh failed: {g.error}</p>}
                    <p className="mt-2 font-mono text-xs text-ink-muted">{p.fetchedAt ? `Checked ${relative(p.fetchedAt, now)}` : "Not fetched yet"}</p>
                  </div>
                  <div className="flex flex-wrap items-center gap-1">
                    <ActionButton action={moveProjectAction.bind(null, event.id, p.id, "up")} className={i === 0 ? "invisible" : ""}>
                      ↑<span className="sr-only"> Move {p.repo} up</span>
                    </ActionButton>
                    <ActionButton action={moveProjectAction.bind(null, event.id, p.id, "down")} className={i === projects.length - 1 ? "invisible" : ""}>
                      ↓<span className="sr-only"> Move {p.repo} down</span>
                    </ActionButton>
                    <ActionButton action={refreshProjectAction.bind(null, event.id, p.id)}>Refresh now</ActionButton>
                    <ActionButton action={removeProjectAction.bind(null, event.id, p.id)} confirm={`Remove ${p.repo} from this event? Tasks linked to it stay, unlinked.`} tone="danger">
                      Remove
                    </ActionButton>
                  </div>
                </div>
                <details className="mt-3 border-t-2 border-dashed border-ink/20 pt-3">
                  <summary className="cursor-pointer text-sm font-medium">Notes, setup steps and settings</summary>
                  <ActionForm action={updateProjectAction.bind(null, event.id, p.id)} submit="Save project" className="mt-3">
                    <div className="grid gap-3 md:grid-cols-2">
                      <div>
                        <label htmlFor={`n-${p.id}`} className={label}>Why this project <span className="font-normal text-ink-muted">(shown on Overview)</span></label>
                        <textarea id={`n-${p.id}`} name="notesMd" rows={4} maxLength={5000} defaultValue={p.notesMd} className={field} />
                      </div>
                      <div>
                        <label htmlFor={`s-${p.id}`} className={label}>Setup steps <span className="font-normal text-ink-muted">(shown on Start here)</span></label>
                        <textarea id={`s-${p.id}`} name="setupMd" rows={4} maxLength={5000} defaultValue={p.setupMd} className={field} placeholder={"One step per line"} />
                      </div>
                    </div>
                    <div className="grid gap-3 md:grid-cols-3">
                      <div>
                        <label htmlFor={`t-${p.id}`} className={label}>Tags</label>
                        <input id={`t-${p.id}`} name="tags" defaultValue={p.tags.join(", ")} placeholder="docs, web, python" className={field} />
                      </div>
                      <div>
                        <label htmlFor={`d-${p.id}`} className={label}>Difficulty</label>
                        <select id={`d-${p.id}`} name="difficulty" defaultValue={p.difficulty ?? ""} className={field}>
                          <option value="">Not set</option>
                          {PROJECT_DIFFICULTY.map((d) => (
                            <option key={d} value={d}>{d[0].toUpperCase() + d.slice(1)}</option>
                          ))}
                        </select>
                      </div>
                      <div>
                        <label htmlFor={`l-${p.id}`} className={label}>Issue label</label>
                        <input id={`l-${p.id}`} name="issueLabel" defaultValue={p.issueLabel} maxLength={50} required className={field} />
                      </div>
                    </div>
                    <label className={`${toggle} max-w-md`}>
                      <input type="checkbox" name="hidden" defaultChecked={p.hidden} className="mt-0.5 size-5 shrink-0 accent-ink" />
                      <span>Hide from participants</span>
                    </label>
                  </ActionForm>
                </details>
              </li>
            );
          })}
        </ol>
      )}
    </div>
  );
}
