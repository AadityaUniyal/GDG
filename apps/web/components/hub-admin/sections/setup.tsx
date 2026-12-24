import Link from "next/link";
import type { EventFeatures, EventTheme } from "@gdg/core/db/schema";
import { db } from "@gdg/core/lib/db";
import { addStaffAction, listHubSessions, listProjects, listStaff, listTasksForStaff, listEventDays, removeStaffAction } from "@gdg/core/modules/hub";
import { ActionButton, ActionForm } from "../kit";
import { field, hint, label, panel } from "../styles";
import type { HubEvent } from "../manager";

/** A readiness checklist (what participants will see is missing) and the event's own team. */
export async function SetupSection({ event, features, theme }: { event: HubEvent; features: EventFeatures; theme: EventTheme }) {
  const [staff, sessions, projects, tasks, days] = await Promise.all([
    listStaff(db, event.id),
    listHubSessions(db, event.id),
    listProjects(db, event.id),
    listTasksForStaff(db, event.id),
    listEventDays(db, event.id),
  ]);
  const noLink = sessions.filter((s) => !s.joinUrl);
  const checks: { ok: boolean; text: string; fix?: string }[] = [
    { ok: features.hub, text: features.hub ? "Hub is on" : "Hub is off: participants can't open it yet", fix: `/admin/events/${event.id}` },
    { ok: event.status !== "draft", text: event.status !== "draft" ? "Event is published" : "Event is still a draft", fix: `/admin/events/${event.id}` },
    { ok: days.length > 0, text: days.length ? `${days.length} day banner${days.length === 1 ? "" : "s"}` : "No day banners yet (the hub shows a plain welcome)", fix: "?s=days" },
    {
      ok: sessions.length > 0 && noLink.length === 0,
      text: sessions.length === 0 ? "No sessions yet: add them under Extras" : noLink.length ? `${noLink.length} session${noLink.length === 1 ? " has" : "s have"} no Meet link` : "Every session has a Meet link",
      fix: sessions.length === 0 ? `/admin/events/${event.id}/extras` : "?s=sessions",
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

      <section aria-labelledby="team-h">
        <h2 id="team-h" className="text-xl font-medium">Event team</h2>
        <p className="mt-1 text-ink-muted">
          Organisers can change everything in this hub; mentors review submissions and give points. Their access covers this event only. Chapter leads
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
