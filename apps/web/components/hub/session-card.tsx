import { joinLabel, sessionState, type HubSession, type SessionState } from "@gdg/core/modules/hub";
import { cn } from "@gdg/ui/ui/cn";
import { formatEventDate } from "@gdg/core/lib/format";
import { sessionCalendarUrl } from "@/lib/calendar";
import { FlapCountdown } from "./flap-countdown";
import { HubIcon } from "./icons";
import { LinkChanged } from "./link-changed";
import { linkPrint } from "./link-print";

const btn =
  "inline-flex min-h-11 items-center justify-center gap-2 rounded-full border-2 border-ink px-5 font-bold transition-[translate,box-shadow,background-color] duration-150 active:translate-x-1 active:translate-y-1 active:shadow-none";
const pressShadow = "shadow-[4px_4px_0_0_var(--color-ink)] hover:-translate-y-0.5 hover:shadow-[6px_6px_0_0_var(--color-ink)]";

/** The folder tab and card colour for each moment of a session (board section 19). Blue = learn, red = live. */
const LOOK: Record<SessionState, { tab: string; card: string }> = {
  upcoming: { tab: "bg-g-blue-pastel", card: "bg-white" },
  joinable: { tab: "bg-g-blue-pastel", card: "bg-g-blue-pastel/40" },
  live: { tab: "bg-g-red-pastel", card: "bg-white" },
  ended: { tab: "bg-off-white", card: "bg-off-white" },
};

const minsAgo = (from: Date, now: Date) => {
  const m = Math.max(0, Math.round((now.getTime() - from.getTime()) / 60_000));
  return m < 1 ? "just started" : m < 60 ? `started ${m} min ago` : `started ${Math.floor(m / 60)} h ${m % 60} min ago`;
};

/**
 * One online session as a folder-tab card, through the day (board sections 05 and 19): days before it offers Add to
 * calendar; on the day a split-flap countdown; from 15 minutes before a Join button named after the call's provider
 * (Meet, Zoom, Teams…); while live a pulsing LIVE chip and "I'm here"; after, an "Ended" chip with the attendance
 * stamp and the recording. The Join button always goes through the hub's stable join link.
 */
export function SessionCard({
  session: s,
  number,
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
  /** Its place in the event's schedule (Session 3). */
  number?: number;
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
  const look = LOOK[state];
  const joinHref = `/e/${slug}/join?s=${s.id}`;
  const showJoin = (state === "joinable" || state === "live") && s.joinUrl;
  const soon = state === "upcoming" && s.startsAt.getTime() - now.getTime() < 36 * 3_600_000;
  return (
    <article className="relative flex h-full flex-col pt-8">
      <span className={cn("absolute top-0 left-5 rounded-t-xl border-2 border-b-0 border-ink px-3 pt-1 pb-2.5 font-mono text-xs font-bold tracking-wide uppercase", look.tab)}>
        {number ? `Session ${number}` : "Session"}
      </span>
      <div className={cn("hub-lift flex flex-1 flex-col rounded-[var(--radius-tile)] border-2 border-ink p-5", look.card, feature && "shadow-hard")}>
        <div className="flex min-h-7 flex-wrap items-center gap-2">
          {state === "live" && (
            <>
              <span className="inline-flex items-center gap-1.5 rounded-full border-2 border-ink bg-g-red px-2.5 py-0.5 font-mono text-xs font-bold text-white uppercase">
                <span aria-hidden className="relative flex size-2">
                  <span className="hub-ring absolute inset-0 rounded-full bg-white" />
                  <span className="relative size-2 rounded-full bg-white" />
                </span>
                Live
              </span>
              <span className="font-mono text-xs text-ink-muted">{minsAgo(s.startsAt, now)}</span>
            </>
          )}
          {state === "joinable" && <span className="rounded-full border-2 border-ink bg-g-blue px-2.5 py-0.5 font-mono text-xs font-bold text-white uppercase">Join open</span>}
          {state === "ended" && (
            <span className={cn("rounded-full border-2 px-2.5 py-0.5 font-mono text-xs font-bold uppercase", attended ? "border-g-green-text bg-g-green-pastel text-g-green-text" : "border-ink/30 text-ink-muted")}>
              {attended ? "Ended · attended" : "Ended"}
            </span>
          )}
          {state === "upcoming" && !soon && <span className="rounded-full border-2 border-ink bg-white px-2.5 py-0.5 font-mono text-xs font-bold uppercase">Coming up</span>}
        </div>

        {(state === "upcoming" && soon) || state === "joinable" ? <FlapCountdown to={s.startsAt.toISOString()} className="mt-3" /> : null}

        <h3 className={cn("mt-3 font-bold tracking-tight", feature ? "text-2xl" : "text-xl", state === "ended" && "text-ink-muted")}>{s.title}</h3>
        <p className="mt-1 font-mono text-xs text-ink-muted">{formatEventDate(s.startsAt, s.endsAt, timezone)}</p>
        {s.description && feature && <p className="mt-2 text-sm leading-relaxed">{s.description}</p>}

        <div className="mt-auto flex flex-wrap items-center gap-3 pt-5">
          {showJoin ? (
            <a href={joinHref} target="_blank" rel="noreferrer" className={cn(btn, pressShadow, "bg-g-green")}>
              <HubIcon name="video" size={18} />
              {joinLabel(s.joinUrl)}
            </a>
          ) : state !== "ended" && !s.joinUrl ? (
            <span className="inline-flex items-center gap-2 rounded-full border-2 border-dashed border-ink px-4 py-2 text-sm text-ink-muted">
              <HubIcon name="clock" size={16} /> Link coming soon
            </span>
          ) : null}
          {state !== "ended" && <LinkChanged sessionId={s.id} print={linkPrint(s.joinUrl)} />}
          {state === "upcoming" && (
            <a
              href={sessionCalendarUrl({ title: s.title, eventTitle, slug, sessionId: s.id, startsAt: s.startsAt, endsAt: s.endsAt })}
              target="_blank"
              rel="noreferrer"
              className={cn(btn, "bg-white shadow-[3px_3px_0_0_var(--color-ink)] hover:-translate-y-0.5")}
            >
              <HubIcon name="calendar" size={18} /> Add to calendar
            </a>
          )}
          {state === "ended" && s.recordingUrl && (
            <a href={s.recordingUrl} target="_blank" rel="noreferrer" className={cn(btn, "bg-g-blue-pastel shadow-[3px_3px_0_0_var(--color-ink)] hover:-translate-y-0.5")}>
              <HubIcon name="play" size={16} /> Watch the recording
            </a>
          )}
          {/* Attendance comes from verifying your GDG Pass on the way into the call; the stamp shows once it's recorded. */}
          {canAttend && attended && (
            <span role="status" className="inline-flex min-h-11 -rotate-[4deg] items-center gap-2 rounded-full border-[3px] border-g-green-text bg-g-green-pastel px-4 font-bold text-g-green-text">
              <HubIcon name="check" size={18} strokeWidth={3} />
              Present{attendancePoints > 0 ? ` · +${attendancePoints} pts` : ""}
            </span>
          )}
        </div>
        {state === "upcoming" && s.joinUrl && <p className="mt-3 text-xs text-g-blue-text">The Join button opens 15 minutes before.</p>}
        {(state === "live" || state === "joinable") && canAttend && !attended && s.joinUrl && <p className="mt-3 text-xs text-ink-muted">Join verifies your GDG Pass first, and that marks you present.</p>}
        {state === "ended" && !s.recordingUrl && feature && <p className="mt-3 text-xs text-ink-muted">The recording will appear here if the organisers share one.</p>}
      </div>
    </article>
  );
}
