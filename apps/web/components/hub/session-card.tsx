import { canMarkAttendance, markAttendanceAction, sessionState, type HubSession, type SessionState } from "@gdg/core/modules/hub";
import { cn } from "@gdg/ui/ui/cn";
import { formatEventDate } from "@gdg/core/lib/format";
import { Countdown } from "@/components/events/countdown";
import { sessionCalendarUrl } from "@/lib/calendar";
import { AttendButton } from "./attend-button";

const STATE: Record<SessionState, { text: string; cls: string }> = {
  upcoming: { text: "Up next", cls: "bg-white" },
  joinable: { text: "Opening soon", cls: "bg-g-blue-pastel" },
  live: { text: "Live now", cls: "bg-g-red text-white" },
  ended: { text: "Ended", cls: "bg-off-white text-ink-muted" },
};

const btn =
  "inline-flex min-h-11 items-center justify-center gap-2 rounded-full border-2 border-ink px-5 font-medium transition-[translate,box-shadow,background-color] duration-150";

/**
 * One online session: its state, the Join button (from 15 minutes before until it ends), Add to calendar before,
 * "I'm here" while live, and the recording afterwards. `feature` is the big Home card.
 */
export function SessionCard({
  session: s,
  slug,
  eventTitle,
  timezone,
  attended,
  canAttend,
  attendancePoints,
  now,
  feature = false,
}: {
  session: HubSession;
  slug: string;
  eventTitle: string;
  timezone: string;
  attended: boolean;
  canAttend: boolean;
  attendancePoints: number;
  now: Date;
  feature?: boolean;
}) {
  const state = sessionState(s, now);
  const st = STATE[state];
  const joinHref = `/e/${slug}/join?s=${s.id}`;
  const showJoin = (state === "joinable" || state === "live") && s.joinUrl;
  return (
    <article
      className={cn(
        "flex h-full flex-col rounded-[var(--radius-tile)] border-2 border-ink p-5",
        state === "live" ? "bg-g-red-pastel" : "bg-white",
        feature && "shadow-hard",
      )}
    >
      <div className="flex flex-wrap items-center gap-2">
        <span className={cn("inline-flex items-center gap-1.5 rounded-full border-2 border-ink px-2.5 py-0.5 font-mono text-xs font-bold uppercase", st.cls)}>
          {state === "live" && (
            <span aria-hidden className="relative flex size-2">
              <span className="absolute inline-flex size-full rounded-full bg-white opacity-75 motion-safe:animate-ping" />
              <span className="relative inline-flex size-2 rounded-full bg-white" />
            </span>
          )}
          {st.text}
        </span>
        {state === "upcoming" && <Countdown startsAt={s.startsAt.toISOString()} endsAt={s.endsAt.toISOString()} />}
      </div>
      <h3 className={cn("mt-3 font-medium", feature ? "text-2xl" : "text-lg")}>{s.title}</h3>
      <p className="mt-1 font-mono text-xs text-ink-muted">{formatEventDate(s.startsAt, s.endsAt, timezone)}</p>
      {s.description && feature && <p className="mt-2 text-sm leading-relaxed">{s.description}</p>}

      <div className="mt-auto flex flex-wrap items-center gap-2 pt-4">
        {showJoin ? (
          <a href={joinHref} target="_blank" rel="noreferrer" className={cn(btn, "bg-g-green shadow-[4px_4px_0_0_var(--color-ink)] hover:-translate-y-0.5 active:translate-y-0.5 active:shadow-none")}>
            Join on Meet <span aria-hidden>↗</span>
          </a>
        ) : state !== "ended" && !s.joinUrl ? (
          <span className="rounded-full border-2 border-dashed border-ink px-4 py-2 text-sm text-ink-muted">Link coming soon</span>
        ) : null}
        {state === "upcoming" && (
          <a href={sessionCalendarUrl({ title: s.title, eventTitle, slug, sessionId: s.id, startsAt: s.startsAt, endsAt: s.endsAt })} target="_blank" rel="noreferrer" className={cn(btn, "bg-white hover:bg-off-white")}>
            Add to calendar
          </a>
        )}
        {state === "ended" && s.recordingUrl && (
          <a href={s.recordingUrl} target="_blank" rel="noreferrer" className={cn(btn, "bg-g-yellow-pastel hover:bg-g-yellow")}>
            Watch the recording <span aria-hidden>↗</span>
          </a>
        )}
        {state === "ended" && !s.recordingUrl && feature && <span className="text-sm text-ink-muted">The recording will appear here if there is one.</span>}
        {canAttend && (canMarkAttendance(s, now) || attended) && (
          <AttendButton mark={markAttendanceAction.bind(null, slug, s.id)} attended={attended} points={attendancePoints} />
        )}
      </div>
      {feature && state === "joinable" && (
        <p className="mt-3 text-sm text-ink-muted">Tip: join with your camera off and mic muted; say hi in the chat.</p>
      )}
    </article>
  );
}
