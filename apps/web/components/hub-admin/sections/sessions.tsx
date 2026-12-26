import { db } from "@gdg/core/lib/db";
import {
  listAttendance,
  listHubSessions,
  markPresentAction,
  MAX_HUB_SESSIONS,
  passTail,
  removeSessionAction,
  saveSessionAction,
  sessionState,
  unmarkAttendanceAction,
  type HubSession,
} from "@gdg/core/modules/hub";
import { formatEventDate } from "@gdg/core/lib/format";
import { toZonedInput } from "@gdg/core/lib/time";
import { RefreshEvery } from "@/components/hub/live";
import { ActionButton, ActionForm } from "../kit";
import { field, hint, label, panel } from "../styles";
import type { HubEvent } from "../manager";

const STATE: Record<string, { text: string; cls: string }> = {
  upcoming: { text: "Upcoming", cls: "bg-white" },
  joinable: { text: "Join open", cls: "bg-g-blue-pastel" },
  live: { text: "Live", cls: "bg-g-red text-white" },
  ended: { text: "Ended", cls: "bg-off-white" },
};

const timeFmt = new Intl.DateTimeFormat("en-IN", { timeZone: "Asia/Kolkata", day: "numeric", month: "short", hour: "numeric", minute: "2-digit" });

/**
 * Sessions are run entirely from the hub: add, edit and remove them, set each one's meeting link, live switch and
 * recording, and see or fix who came. Event-only organisers can't open the Console, so nothing here sends them there.
 */
export async function SessionsSection({ event, canEdit }: { event: HubEvent; canEdit: boolean }) {
  const [sessions, attendance] = await Promise.all([listHubSessions(db, event.id), listAttendance(db, event.id)]);
  const now = new Date();
  const tz = event.timezone;
  const windowMin = toZonedInput(event.startsAt, tz);
  const windowMax = toZonedInput(event.endsAt, tz);

  const anyOpen = sessions.some((x) => ["live", "joinable"].includes(sessionState(x, now)));
  return (
    <div className="space-y-6">
      {/* While a call is open the verified list refreshes itself, so the host can admit people as they verify. */}
      {anyOpen && <RefreshEvery ms={20_000} />}
      <div>
        <h2 className="text-xl font-medium">Sessions &amp; meeting links</h2>
        <p className="mt-1 text-ink-muted">
          Each session needs a time inside the event ({formatEventDate(event.startsAt, event.endsAt, tz)}). Paste any call link (Meet, Zoom, Teams, Jitsi…) or just a Meet
          code (abc-defg-hij); leave it empty to use the event&apos;s link
          {event.meetingUrl ? (
            <>
              {" "}(<span className="font-mono text-sm">{event.meetingUrl.replace("https://", "")}</span>)
            </>
          ) : (
            " (none set yet)"
          )}
          . The Join button appears 15 minutes before a session. Participants verify their GDG Pass on the way in; keep &quot;host must let people in&quot; on in the meeting and admit the names on each session&apos;s verified list. The stable link{" "}
          <span className="font-mono text-sm">/e/{event.slug}/join</span> always opens the current session.
        </p>
      </div>

      {sessions.length === 0 ? (
        <p className="rounded-[var(--radius-tile)] border-2 border-dashed border-ink p-5 text-ink-muted">
          No sessions yet. {canEdit ? "Add the first one below." : "The organisers haven't added any."}
        </p>
      ) : (
        <ol className="space-y-4">
          {sessions.map((s) => (
            <SessionItem
              key={s.id}
              s={s}
              event={event}
              canEdit={canEdit}
              state={sessionState(s, now)}
              marks={attendance.bySession.get(s.id) ?? []}
              confirmed={attendance.confirmed}
              windowMin={windowMin}
              windowMax={windowMax}
            />
          ))}
        </ol>
      )}

      {canEdit && sessions.length < MAX_HUB_SESSIONS && (
        <section className={panel} aria-labelledby="add-session">
          <h3 id="add-session" className="text-lg font-medium">Add a session</h3>
          <p className={hint}>It shows in the hub and on the public event page&apos;s agenda straight away.</p>
          <ActionForm action={saveSessionAction.bind(null, event.id, null)} submit="Add session" pendingLabel="Adding…" className="mt-3">
            <SessionFields idp="new" event={event} windowMin={windowMin} windowMax={windowMax} />
          </ActionForm>
        </section>
      )}
    </div>
  );
}

type Marks = Awaited<ReturnType<typeof listAttendance>>["bySession"] extends Map<string, infer R> ? R : never;

function SessionItem({
  s,
  event,
  canEdit,
  state,
  marks,
  confirmed,
  windowMin,
  windowMax,
}: {
  s: HubSession;
  event: HubEvent;
  canEdit: boolean;
  state: string;
  marks: Marks;
  confirmed: number;
  windowMin: string;
  windowMax: string;
}) {
  const st = STATE[state];
  const started = state === "live" || state === "ended" || s.startsAt <= new Date();
  const callOpen = state === "live" || state === "joinable";
  const verified = marks.filter((m) => m.verifiedAt).length;
  return (
    <li className={panel}>
      <div className="flex flex-wrap items-center gap-2">
        <span className={`rounded-full border-2 border-ink px-2.5 py-0.5 font-mono text-xs uppercase ${st.cls}`}>{st.text}</span>
        <span className="font-mono text-xs text-ink-muted">{formatEventDate(s.startsAt, s.endsAt, event.timezone)}</span>
        {canEdit && (
          <span className="ml-auto">
            <ActionButton
              action={removeSessionAction.bind(null, event.id, s.id)}
              tone="danger"
              confirm={
                marks.length > 0
                  ? `Remove "${s.title}"? ${marks.length} attendance mark${marks.length === 1 ? "" : "s"} and the points they gave go too. This can't be undone.`
                  : `Remove "${s.title}"? This can't be undone.`
              }
            >
              Remove
            </ActionButton>
          </span>
        )}
      </div>
      <p className="mt-1 text-lg font-medium">{s.title}</p>
      {!s.joinUrl && (
        <p className="mt-2 rounded-lg border-2 border-ink bg-g-yellow-pastel px-3 py-1.5 text-sm">
          <strong>No link:</strong> participants will see &quot;Link coming soon&quot; instead of a Join button.
        </p>
      )}

      {canEdit && (
        <details className="group/edit mt-3 rounded-xl border-2 border-ink">
          <summary className="flex cursor-pointer list-none items-center gap-2 px-3 py-2 text-sm font-medium">
            <span aria-hidden className="inline-block transition-transform duration-150 group-open/edit:rotate-90">▸</span>
            Edit time, link and recording
            {s.meetUrl && <span className="ml-auto truncate font-mono text-xs font-normal text-ink-muted">{s.meetUrl.replace("https://", "")}</span>}
          </summary>
          <ActionForm action={saveSessionAction.bind(null, event.id, s.id)} submit="Save" className="border-t-2 border-ink p-3">
            <SessionFields idp={s.id} s={s} event={event} windowMin={windowMin} windowMax={windowMax} />
          </ActionForm>
        </details>
      )}

      {/* Open while the call is open: the host admits people from Meet's waiting room by the names verified here. */}
      <details open={callOpen} className="group/att mt-3 rounded-xl border-2 border-ink bg-off-white">
        <summary className="flex cursor-pointer list-none flex-wrap items-center gap-2 px-3 py-2 text-sm font-medium">
          <span aria-hidden className="inline-block transition-transform duration-150 group-open/att:rotate-90">▸</span>
          Verified passes and attendance
          <span className="rounded-full border-2 border-ink bg-g-green-pastel px-2 font-mono text-xs tabular-nums">{verified} verified</span>
          <span className="rounded-full border-2 border-ink bg-white px-2 font-mono text-xs tabular-nums">
            {marks.length} of {confirmed}
          </span>
          <span className="font-normal text-ink-muted">confirmed participants present</span>
        </summary>
        <div className="space-y-3 border-t-2 border-ink p-3">
          {marks.length === 0 ? (
            <p className="text-sm text-ink-muted">{started ? "Nobody has verified their pass yet." : "People verify their GDG Pass on the way in, from 15 minutes before the start."}</p>
          ) : (
            <ul className="divide-y divide-ink/15">
              {marks.map((m) => (
                <li key={m.id} className="flex flex-wrap items-center gap-x-3 gap-y-1 py-1.5 text-sm">
                  <span className="font-medium">{m.name}</span>
                  <span className="text-ink-muted">{m.email}</span>
                  {m.verifiedAt ? (
                    <span className="inline-flex items-center gap-1 rounded-full border-2 border-g-green-text bg-g-green-pastel px-2 font-mono text-xs font-bold text-g-green-text">
                      ✓ pass {passTail(m.ticketCode)} · {timeFmt.format(m.verifiedAt)}
                    </span>
                  ) : (
                    <span className="font-mono text-xs text-ink-muted">
                      {m.by === "organiser" ? "marked by the team" : "self, not verified"} · {timeFmt.format(m.markedAt)}
                    </span>
                  )}
                  {canEdit && (
                    <span className="ml-auto">
                      <ActionButton
                        action={unmarkAttendanceAction.bind(null, event.id, m.id)}
                        tone="danger"
                        confirm={`Remove ${m.name}'s attendance for "${s.title}"? Any attendance points it gave are taken back.`}
                      >
                        Undo
                      </ActionButton>
                    </span>
                  )}
                </li>
              ))}
            </ul>
          )}
          {canEdit && (
            <ActionForm action={markPresentAction.bind(null, event.id, s.id)} submit="Mark present" variant="secondary" pendingLabel="Marking…">
              <div>
                <label htmlFor={`att-${s.id}`} className={label}>Mark someone present</label>
                <input id={`att-${s.id}`} name="email" type="email" required placeholder="their account email" className={field} />
                <p className={hint}>For someone who came but couldn&apos;t mark themselves. They need a confirmed place.</p>
              </div>
            </ActionForm>
          )}
        </div>
      </details>
    </li>
  );
}

function SessionFields({
  idp,
  s,
  event,
  windowMin,
  windowMax,
}: {
  idp: string;
  s?: HubSession;
  event: HubEvent;
  windowMin: string;
  windowMax: string;
}) {
  const tz = event.timezone;
  return (
    <>
      <div className="grid gap-3 md:grid-cols-2">
        <div className="md:col-span-2">
          <label htmlFor={`t-${idp}`} className={label}>Title</label>
          <input id={`t-${idp}`} name="title" required minLength={2} maxLength={120} defaultValue={s?.title ?? ""} placeholder="Day 1 · Kick-off and first PR" className={field} />
        </div>
        <div className="md:col-span-2">
          <label htmlFor={`d-${idp}`} className={label}>What happens <span className="font-normal text-ink-muted">(optional)</span></label>
          <textarea id={`d-${idp}`} name="description" rows={2} maxLength={500} defaultValue={s?.description ?? ""} className={field} />
        </div>
        <div>
          <label htmlFor={`s-${idp}`} className={label}>Starts</label>
          <input id={`s-${idp}`} name="startsAt" type="datetime-local" required min={windowMin} max={windowMax} defaultValue={s ? toZonedInput(s.startsAt, tz) : ""} className={field} />
        </div>
        <div>
          <label htmlFor={`e-${idp}`} className={label}>Ends</label>
          <input id={`e-${idp}`} name="endsAt" type="datetime-local" required min={windowMin} max={windowMax} defaultValue={s ? toZonedInput(s.endsAt, tz) : ""} className={field} />
        </div>
      </div>
      <div className="grid gap-3 md:grid-cols-[1fr_1fr_11rem]">
        <div>
          <label htmlFor={`m-${idp}`} className={label}>Meeting link</label>
          <input id={`m-${idp}`} name="meet" defaultValue={s?.meetUrl ?? ""} placeholder={event.meetingUrl ? "Using the event's link" : "https://zoom.us/j/… or abc-defg-hij"} inputMode="url" className={field} />
          <p className={hint}>{event.meetingUrl ? "Empty: uses the event's link." : "Empty and no event link: no Join button."}</p>
        </div>
        <div>
          <label htmlFor={`r-${idp}`} className={label}>Recording <span className="font-normal text-ink-muted">(after)</span></label>
          <input id={`r-${idp}`} name="recordingUrl" defaultValue={s?.recordingUrl ?? ""} placeholder="https://youtu.be/…" className={field} />
        </div>
        <div>
          <label htmlFor={`l-${idp}`} className={label}>Live status</label>
          <select id={`l-${idp}`} name="live" defaultValue={!s || s.liveOverride === null ? "auto" : s.liveOverride ? "live" : "off"} className={field}>
            <option value="auto">By the clock</option>
            <option value="live">Live now</option>
            <option value="off">Not live</option>
          </select>
          <p className={hint}>Override if it starts early or runs late.</p>
        </div>
      </div>
    </>
  );
}
