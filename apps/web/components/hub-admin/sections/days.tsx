import { EVENT_COLOURS, PIXEL_MOODS, resolveTheme } from "@gdg/core/db/schema";
import { db } from "@gdg/core/lib/db";
import { listEventDays, removeDayAction, saveDayAction, type HubDay } from "@gdg/core/modules/hub";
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

/** The fields for one banner. Existing banners pass their values; the slot is fixed once saved. */
function DayFields({ id, dates, d, defaultSlot, showMood }: { id: string; dates: string[]; d?: HubDay; defaultSlot?: string; showMood: boolean }) {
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
            <label htmlFor={`${id}-mood`} className={label}>Pixel&apos;s mood</label>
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
      <div className="grid gap-3 sm:grid-cols-[12rem_1fr]">
        <div>
          <label htmlFor={`${id}-cta`} className={label}>Button label <span className="font-normal text-ink-muted">(optional)</span></label>
          <input id={`${id}-cta`} name="ctaLabel" maxLength={40} defaultValue={d?.ctaLabel ?? ""} placeholder="Open the projects" className={field} />
        </div>
        <div>
          <label htmlFor={`${id}-target`} className={label}>Button link</label>
          <input id={`${id}-target`} name="ctaTarget" maxLength={500} defaultValue={d?.ctaTarget ?? ""} placeholder="https://…" className={field} />
        </div>
      </div>
    </>
  );
}

export async function DaysSection({ event }: { event: HubEvent }) {
  const days = await listEventDays(db, event.id);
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
                    <DayFields id={`d-${d.id}`} dates={dates} d={d} showMood={git} />
                  </ActionForm>
                  <div className="mt-3">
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
        <DayFields id="d-new" dates={dates} defaultSlot={firstFree} showMood={git} />
      </ActionForm>
    </div>
  );
}
