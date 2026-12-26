import { EVENT_COLOURS, PIXEL_MOODS, resolveTheme } from "@gdg/core/db/schema";
import { db } from "@gdg/core/lib/db";
import { listEventDays, listHubSessions, listTasksForStaff, removeDayAction, saveDayAction, type HubDay } from "@gdg/core/modules/hub";
import { hubTeamHref } from "@/lib/event-href";
import { dayLabel, eventDates } from "@/lib/hub-format";
import { ActionButton, ActionForm } from "../kit";
import { field, hint, label, panel } from "../styles";
import type { HubEvent } from "../manager";

const COLOUR_BG: Record<string, string> = { blue: "bg-g-blue-pastel", green: "bg-g-green-pastel", yellow: "bg-g-yellow-pastel", red: "bg-g-red-pastel" };

function slotLabel(d: Pick<HubDay, "slot" | "day">) {
  if (d.slot === "before") return "Before it starts";
  if (d.slot === "after") return "After it ends";
  return d.day ? dayLabel(d.day) : "Day";
}

// Sessions often share a name ("Assignment day"), so the picker shows each one's date.
const sessionDay = new Intl.DateTimeFormat("en-IN", { timeZone: "Asia/Kolkata", weekday: "short", day: "numeric", month: "short" });

type Targets = { tasks: { id: string; title: string }[]; sessions: { id: string; title: string }[] };

/** The stored button target as the picker's value: "", "task:<id>", "session:<id>" or "url" (address in ctaUrl). */
function pickerValue(target: string | null | undefined) {
  if (!target) return "";
  return target.startsWith("https://") ? "url" : target;
}

/** The fields for one banner. Existing banners pass their values; the slot is fixed once saved. */
function DayFields({
  id,
  dates,
  d,
  defaultSlot,
  showMood,
  targets,
}: {
  id: string;
  dates: string[];
  d?: HubDay;
  defaultSlot?: string;
  showMood: boolean;
  targets: Targets;
}) {
  const picked = pickerValue(d?.ctaTarget);
  // A banner can still point at a task or session that was removed since; keep it selectable so saving explains.
  const gone = picked.includes(":") && ![...targets.tasks.map((t) => `task:${t.id}`), ...targets.sessions.map((x) => `session:${x.id}`)].includes(picked);
  const slotValue = defaultSlot ?? `day:${dates[0] ?? ""}`;
  return (
    <>
      {d ? (
        <>
          <input type="hidden" name="slot" value={d.slot} />
          <input type="hidden" name="day" value={d.day ?? ""} />
        </>
      ) : (
        <div>
          <label htmlFor={`${id}-slot`} className={label}>Shows on</label>
          <select id={`${id}-slot`} name="slotDay" defaultValue={slotValue} className={field}>
            <option value="before">Before the event starts</option>
            {dates.map((day, i) => (
              <option key={day} value={`day:${day}`}>
                Day {i + 1} · {dayLabel(day)}
              </option>
            ))}
            <option value="after">After the event ends</option>
          </select>
        </div>
      )}
      <div className="grid gap-3 sm:grid-cols-[10rem_1fr]">
        <div>
          <label htmlFor={`${id}-stage`} className={label}>Stage</label>
          <input id={`${id}-stage`} name="stage" required maxLength={40} defaultValue={d?.stage} placeholder="Discover" className={field} />
        </div>
        <div>
          <label htmlFor={`${id}-headline`} className={label}>Headline</label>
          <input id={`${id}-headline`} name="headline" required maxLength={140} defaultValue={d?.headline} placeholder="Welcome! Tonight we meet at 8 PM" className={field} />
        </div>
      </div>
      <div>
        <label htmlFor={`${id}-body`} className={label}>Message <span className="font-normal text-ink-muted">(optional)</span></label>
        <textarea id={`${id}-body`} name="bodyMd" rows={3} maxLength={2000} defaultValue={d?.bodyMd} className={field} />
      </div>
      <div className="grid gap-3 sm:grid-cols-2">
        <div>
          <label htmlFor={`${id}-colour`} className={label}>Colour</label>
          <select id={`${id}-colour`} name="colour" defaultValue={d?.colour ?? "green"} className={field}>
            {EVENT_COLOURS.map((c) => (
              <option key={c} value={c}>{c[0].toUpperCase() + c.slice(1)}</option>
            ))}
          </select>
        </div>
        {showMood ? (
          <div>
            <label htmlFor={`${id}-mood`} className={label}>Forky&apos;s mood</label>
            <select id={`${id}-mood`} name="mood" defaultValue={d?.mood ?? "happy"} className={field}>
              {PIXEL_MOODS.map((m) => (
                <option key={m} value={m}>{m.replace("-", " ")}</option>
              ))}
            </select>
          </div>
        ) : (
          <input type="hidden" name="mood" value={d?.mood ?? "happy"} />
        )}
      </div>
      <fieldset className="group grid gap-3 rounded-xl border-2 border-dashed border-ink/30 p-3 sm:grid-cols-[12rem_1fr]">
        <legend className="px-1 text-sm font-medium">Button <span className="font-normal text-ink-muted">(optional)</span></legend>
        <div>
          <label htmlFor={`${id}-cta`} className={label}>Label</label>
          <input id={`${id}-cta`} name="ctaLabel" maxLength={40} defaultValue={d?.ctaLabel ?? ""} placeholder="Start today's task" className={field} />
        </div>
        <div>
          <label htmlFor={`${id}-target`} className={label}>Goes to</label>
          <select id={`${id}-target`} name="ctaTarget" defaultValue={picked} className={field}>
            <option value="">No button</option>
            {targets.tasks.length > 0 && (
              <optgroup label="A task">
                {targets.tasks.map((t) => (
                  <option key={t.id} value={`task:${t.id}`}>{t.title}</option>
                ))}
              </optgroup>
            )}
            {targets.sessions.length > 0 && (
              <optgroup label="A session (opens the call when it's time)">
                {targets.sessions.map((x) => (
                  <option key={x.id} value={`session:${x.id}`}>{x.title}</option>
                ))}
              </optgroup>
            )}
            {gone && <option value={picked}>A task or session that was removed</option>}
            <option value="url">A web page…</option>
          </select>
        </div>
        <div className="hidden sm:col-span-2 group-has-[option[value=url]:checked]:block">
          <label htmlFor={`${id}-url`} className={label}>Web page address</label>
          <input id={`${id}-url`} name="ctaUrl" inputMode="url" maxLength={500} defaultValue={picked === "url" ? (d?.ctaTarget ?? "") : ""} placeholder="https://…" className={field} />
          <p className={hint}>Opens in a new tab.</p>
        </div>
      </fieldset>
    </>
  );
}

export async function DaysSection({ event }: { event: HubEvent }) {
  const [days, tasks, sessions] = await Promise.all([listEventDays(db, event.id), listTasksForStaff(db, event.id), listHubSessions(db, event.id)]);
  const targets: Targets = { tasks: tasks.map((t) => ({ id: t.id, title: t.title })), sessions: sessions.map((x) => ({ id: x.id, title: `${sessionDay.format(x.startsAt)} · ${x.title}` })) };
  // Banner previews are a team tool, so they open the hub in the team view.
  const previewHref = (d: Pick<HubDay, "slot" | "day">) => hubTeamHref(event.slug, `/e/${event.slug}?day=${d.slot === "day" ? d.day : d.slot}`);
  const dates = eventDates(event.startsAt, event.endsAt);
  const git = resolveTheme(event.theme).skin === "git";
  const used = new Set(days.map((d) => (d.slot === "day" ? `day:${d.day}` : d.slot)));
  const firstFree = ["before", ...dates.map((d) => `day:${d}`), "after"].find((s) => !used.has(s));

  return (
    <div className="space-y-6">
      <div>
        <h2 className="text-xl font-medium">Day banners</h2>
        <p className="mt-1 text-ink-muted">
          The big card at the top of the hub. It switches at midnight India time; on a day without its own banner, the previous day&apos;s stays up.
          Use Preview to see any banner as participants will on its day.
        </p>
      </div>
      {days.length > 0 && (
        <ul className="space-y-3">
          {days.map((d) => (
            <li key={d.id} className={`${panel} ${COLOUR_BG[d.colour] ?? ""}`}>
              <details>
                <summary className="flex cursor-pointer flex-wrap items-center gap-3">
                  <span className="font-mono text-xs uppercase">{slotLabel(d)}</span>
                  <span className="rounded-full border-2 border-ink bg-white px-2 py-0.5 text-xs font-medium">{d.stage}</span>
                  <span className="min-w-0 flex-1 truncate font-medium">{d.headline}</span>
                  <span className="text-sm underline underline-offset-4">Edit</span>
                </summary>
                <div className="mt-4 border-t-2 border-dashed border-ink/20 pt-4">
                  <ActionForm action={saveDayAction.bind(null, event.id)} submit="Save banner">
                    <DayFields id={`d-${d.id}`} dates={dates} d={d} showMood={git} targets={targets} />
                  </ActionForm>
                  <div className="mt-3 flex flex-wrap items-center gap-3">
                    <a href={previewHref(d)} target="_blank" rel="noreferrer" className="text-sm font-medium underline underline-offset-4">
                      Preview in the hub <span aria-hidden>↗</span>
                    </a>
                    <ActionButton action={removeDayAction.bind(null, event.id, d.id)} confirm="Remove this banner?" tone="danger">
                      Remove banner
                    </ActionButton>
                  </div>
                </div>
              </details>
            </li>
          ))}
        </ul>
      )}
      <ActionForm action={saveDayAction.bind(null, event.id)} submit="Add banner" className={panel}>
        <h3 className="font-medium">Add a banner</h3>
        <p className={hint}>Picking a day that already has one replaces it.</p>
        <DayFields id="d-new" dates={dates} defaultSlot={firstFree} showMood={git} targets={targets} />
      </ActionForm>
    </div>
  );
}
