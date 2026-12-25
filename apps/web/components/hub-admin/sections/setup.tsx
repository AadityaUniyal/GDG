import Link from "next/link";
import type { EventFeatures, EventTheme } from "@gdg/core/db/schema";
import { db } from "@gdg/core/lib/db";
import { addStaffAction, listHubSessions, listProjects, listStaff, listTasksForStaff, listEventDays, removeStaffAction, saveHubPartsAction } from "@gdg/core/modules/hub";
import { ActionButton, ActionForm } from "../kit";
import { field, hint, label, panel, toggle } from "../styles";
import type { HubEvent } from "../manager";

const PARTS: { name: "projects" | "challenges" | "leaderboard" | "announcements"; label: string; hint: string }[] = [
  { name: "projects", label: "GitHub projects", hint: "Paste repository links; the hub shows each repo's details and beginner issues." },
  { name: "challenges", label: "Tasks and submissions", hint: "Post tasks; people submit a link or text and the team reviews them." },
  { name: "leaderboard", label: "Points and leaderboard", hint: "Scores from accepted work and points given by hand. Visibility and freezing are under Points." },
  { name: "announcements", label: "Announcements", hint: "Updates shown only inside this hub." },
];

/**
 * A readiness checklist (what participants will see is missing), the hub's own settings and the event's team.
 * Every Fix link stays inside the hub, because event-only organisers can't open the Console. Publishing a draft is
 * the one thing only a chapter lead can do, from the Console.
 */
export async function SetupSection({
  event,
  features,
  theme,
  basePath,
}: {
  event: HubEvent;
  features: EventFeatures;
  theme: EventTheme;
  basePath: string;
}) {
  const inConsole = basePath.startsWith("/admin");
  const [staff, sessions, projects, tasks, days] = await Promise.all([
    listStaff(db, event.id),
    listHubSessions(db, event.id),
    listProjects(db, event.id),
    listTasksForStaff(db, event.id),
    listEventDays(db, event.id),
  ]);
  const noLink = sessions.filter((s) => !s.joinUrl);
  const checks: { ok: boolean; text: string; fix?: string }[] = [
    { ok: features.hub, text: features.hub ? "Hub is on" : "Hub is off: participants can't open it yet", fix: "?s=setup#hub-settings" },
    {
      ok: event.status !== "draft",
      text: event.status !== "draft" ? "Event is published" : inConsole ? "Event is still a draft" : "Event is still a draft: a chapter lead publishes it from the Console",
      fix: inConsole ? `/admin/events/${event.id}` : undefined,
    },
    { ok: days.length > 0, text: days.length ? `${days.length} day banner${days.length === 1 ? "" : "s"}` : "No day banners yet (the hub shows a plain welcome)", fix: "?s=days" },
    {
      ok: sessions.length > 0 && noLink.length === 0,
      text: sessions.length === 0 ? "No sessions yet" : noLink.length ? `${noLink.length} session${noLink.length === 1 ? " has" : "s have"} no meeting link` : "Every session has a meeting link",
      fix: "?s=sessions",
    },
  ];
  if (features.projects) checks.push({ ok: projects.length > 0, text: projects.length ? `${projects.length} project${projects.length === 1 ? "" : "s"}` : "Projects are on but none are listed", fix: "?s=projects" });
  if (features.challenges) {
    const open = tasks.filter((t) => t.opensAt).length;
    checks.push({ ok: tasks.length > 0, text: tasks.length ? `${tasks.length} task${tasks.length === 1 ? "" : "s"}, ${open} published` : "Tasks are on but none exist", fix: "?s=tasks" });
  }

  return (
    <div className="space-y-8">
      <section aria-labelledby="ready-h">
        <h2 id="ready-h" className="text-xl font-medium">Ready for participants?</h2>
        <p className="mt-1 text-ink-muted">
          Hub address: <span className="font-mono">/e/{event.slug}</span> · Look: {theme.skin === "git" ? "Open source" : "Standard"}
        </p>
        <ul className={`${panel} mt-4 divide-y-2 divide-ink/10 p-0 sm:p-0`}>
          {checks.map((c) => (
            <li key={c.text} className="flex items-center gap-3 px-4 py-3">
              <span aria-hidden className={`grid size-7 shrink-0 place-items-center rounded-full border-2 border-ink text-sm font-bold ${c.ok ? "bg-g-green" : "bg-g-yellow"}`}>
                {c.ok ? "✓" : "!"}
              </span>
              <span className="flex-1">
                <span className="sr-only">{c.ok ? "Done: " : "To do: "}</span>
                {c.text}
              </span>
              {!c.ok && c.fix && (
                <Link href={c.fix} className="text-sm font-medium underline underline-offset-4">
                  Fix
                </Link>
              )}
            </li>
          ))}
        </ul>
      </section>

      <section id="hub-settings" aria-labelledby="settings-h" className="scroll-mt-24">
        <h2 id="settings-h" className="text-xl font-medium">Hub settings</h2>
        <p className="mt-1 text-ink-muted">Participants only see the parts that are on. The same settings appear on the event&apos;s Details page in the Console.</p>
        <ActionForm action={saveHubPartsAction.bind(null, event.id)} submit="Save hub settings" className={`${panel} mt-4`}>
          <label className={`${toggle} bg-g-green-pastel/40`}>
            <input type="checkbox" name="hub" defaultChecked={features.hub} className="mt-0.5 size-5 shrink-0 accent-ink" />
            <span>
              Hub is open to participants
              <span className={`${hint} block font-normal`}>Off: only the team can open /e/{event.slug}. Fill it in first, then switch it on.</span>
            </span>
          </label>
          <div className="grid gap-3 sm:grid-cols-2">
            <div>
              <label htmlFor="hs-skin" className={label}>Look</label>
              <select id="hs-skin" name="skin" defaultValue={theme.skin} className={field}>
                <option value="gdg">Standard</option>
                <option value="git">Open source (branch lines, commit-graph journey, Pixel)</option>
              </select>
            </div>
            <div>
              <label htmlFor="hs-att" className={label}>Points per session attended</label>
              <input id="hs-att" name="attendancePoints" type="number" min={0} max={100} step={1} defaultValue={features.attendancePoints} className={field} />
              <p className={hint}>Given when someone marks themselves present. 0 = none.</p>
            </div>
          </div>
          <div className="grid gap-3 sm:grid-cols-2">
            {PARTS.map((p) => (
              <label key={p.name} className={toggle}>
                <input type="checkbox" name={p.name} defaultChecked={features[p.name]} className="mt-0.5 size-5 shrink-0 accent-ink" />
                <span>
                  {p.label}
                  <span className={`${hint} block font-normal`}>{p.hint}</span>
                </span>
              </label>
            ))}
          </div>
        </ActionForm>
      </section>

      <section aria-labelledby="team-h">
        <h2 id="team-h" className="text-xl font-medium">Event team</h2>
        <p className="mt-1 text-ink-muted">
          Organisers can change everything in this hub; mentors review submissions and give points. Their access covers this event only. The core team, event heads and leads
          already reach every hub.
        </p>
        <div className="mt-4 grid gap-5 lg:grid-cols-[1fr_20rem]">
          {staff.length === 0 ? (
            <p className="rounded-[var(--radius-tile)] border-2 border-dashed border-ink p-5 text-ink-muted">No event-only team yet.</p>
          ) : (
            <ul className={`${panel} divide-y-2 divide-ink/10 p-0 sm:p-0`}>
              {staff.map((s) => (
                <li key={s.userId} className="flex flex-wrap items-center gap-3 px-4 py-3">
                  <div className="min-w-0 flex-1">
                    <p className="font-medium">{s.name}</p>
                    <p className="truncate text-sm text-ink-muted">{s.email}</p>
                  </div>
                  <span className={`rounded-full border-2 border-ink px-2.5 py-0.5 font-mono text-xs uppercase ${s.role === "organiser" ? "bg-g-blue-pastel" : "bg-g-yellow-pastel"}`}>{s.role}</span>
                  <ActionButton action={removeStaffAction.bind(null, event.id, s.userId)} confirm={`Remove ${s.name} from this event's team?`} tone="danger">
                    Remove<span className="sr-only"> {s.name}</span>
                  </ActionButton>
                </li>
              ))}
            </ul>
          )}
          <ActionForm action={addStaffAction.bind(null, event.id)} submit="Add to team" className={panel}>
            <h3 className="font-medium">Add someone</h3>
            <div>
              <label htmlFor="staff-email" className={label}>Account email</label>
              <input id="staff-email" name="email" type="email" required className={field} placeholder="name@geu.ac.in" />
              <p className={hint}>They need to have signed in once.</p>
            </div>
            <div>
              <label htmlFor="staff-role" className={label}>Role</label>
              <select id="staff-role" name="role" className={field} defaultValue="organiser">
                <option value="organiser">Organiser: manages the whole hub</option>
                <option value="mentor">Mentor: reviews and gives points</option>
              </select>
            </div>
          </ActionForm>
        </div>
      </section>
    </div>
  );
}
