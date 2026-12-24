import Link from "next/link";
import { db } from "@gdg/core/lib/db";
import { listHubSessions, sessionState, updateSessionHubAction } from "@gdg/core/modules/hub";
import { formatEventDate } from "@gdg/core/lib/format";
import { ActionForm } from "../kit";
import { field, hint, label, panel } from "../styles";
import type { HubEvent } from "../manager";

const STATE: Record<string, { text: string; cls: string }> = {
  upcoming: { text: "Upcoming", cls: "bg-white" },
  joinable: { text: "Join open", cls: "bg-g-blue-pastel" },
  live: { text: "Live", cls: "bg-g-red text-white" },
  ended: { text: "Ended", cls: "bg-off-white" },
};

/** Meet links per session: the event's default link, a per-session override, the live switch and the recording. */
export async function SessionsSection({ event }: { event: HubEvent }) {
  const sessions = await listHubSessions(db, event.id);
  const now = new Date();
  return (
    <div className="space-y-6">
      <div>
        <h2 className="text-xl font-medium">Sessions &amp; Meet links</h2>
        <p className="mt-1 text-ink-muted">
          Paste a Meet link or just its code (abc-defg-hij). Leave it empty to use the event&apos;s link
          {event.meetingUrl ? (
            <>
              {" "}(<span className="font-mono text-sm">{event.meetingUrl.replace("https://", "")}</span>)
            </>
          ) : (
            " (none set yet: add one on the Details page)"
          )}
          . The Join button appears 15 minutes before each session and goes 30 minutes after it ends. Participants can also use the stable link{" "}
          <span className="font-mono text-sm">/e/{event.slug}/join</span>, which always opens the current session.
        </p>
      </div>
      {sessions.length === 0 ? (
        <p className="rounded-[var(--radius-tile)] border-2 border-dashed border-ink p-5 text-ink-muted">
          No sessions yet. Add them under{" "}
          <Link href={`/admin/events/${event.id}/extras`} className="underline underline-offset-4">Extras › Agenda</Link>, then come back to give each one its link.
        </p>
      ) : (
        <ol className="space-y-3">
          {sessions.map((s) => {
            const st = STATE[sessionState(s, now)];
            return (
              <li key={s.id} className={panel}>
                <div className="flex flex-wrap items-center gap-2">
                  <span className={`rounded-full border-2 border-ink px-2.5 py-0.5 font-mono text-xs uppercase ${st.cls}`}>{st.text}</span>
                  <span className="font-mono text-xs text-ink-muted">{formatEventDate(s.startsAt, s.endsAt, event.timezone)}</span>
                </div>
                <p className="mt-1 text-lg font-medium">{s.title}</p>
                {!s.joinUrl && (
                  <p className="mt-2 rounded-lg border-2 border-ink bg-g-yellow-pastel px-3 py-1.5 text-sm">
                    <strong>No link:</strong> participants will see &quot;Link coming soon&quot; instead of a Join button.
                  </p>
                )}
                <ActionForm action={updateSessionHubAction.bind(null, event.id, s.id)} submit="Save" className="mt-3">
                  <div className="grid gap-3 md:grid-cols-[1fr_1fr_11rem]">
                    <div>
                      <label htmlFor={`m-${s.id}`} className={label}>Meet link for this session</label>
                      <input id={`m-${s.id}`} name="meet" defaultValue={s.meetUrl ?? ""} placeholder={event.meetingUrl ? "Using the event's link" : "abc-defg-hij"} className={field} />
                      <p className={hint}>{event.meetingUrl ? "Empty: uses the event's link." : "Empty and no event link: no Join button."}</p>
                    </div>
                    <div>
                      <label htmlFor={`r-${s.id}`} className={label}>Recording <span className="font-normal text-ink-muted">(after)</span></label>
                      <input id={`r-${s.id}`} name="recordingUrl" defaultValue={s.recordingUrl ?? ""} placeholder="https://youtu.be/…" className={field} />
                    </div>
                    <div>
                      <label htmlFor={`l-${s.id}`} className={label}>Live status</label>
                      <select id={`l-${s.id}`} name="live" defaultValue={s.liveOverride === null ? "auto" : s.liveOverride ? "live" : "off"} className={field}>
                        <option value="auto">By the clock</option>
                        <option value="live">Live now</option>
                        <option value="off">Not live</option>
                      </select>
                      <p className={hint}>Override if it starts early or runs late.</p>
                    </div>
                  </div>
                </ActionForm>
              </li>
            );
          })}
        </ol>
      )}
    </div>
  );
}
