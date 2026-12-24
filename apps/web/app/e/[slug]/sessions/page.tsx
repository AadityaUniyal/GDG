import { Suspense } from "react";
import { db } from "@gdg/core/lib/db";
import { attendedSessionIds, listHubSessions, sessionState } from "@gdg/core/modules/hub";
import { cn } from "@gdg/ui/ui/cn";
import { SessionCard } from "@/components/hub/session-card";
import { requireHubPart } from "@/lib/hub";

export default function SessionsPage(props: PageProps<"/e/[slug]/sessions">) {
  return (
    <Suspense fallback={<div aria-busy="true" className="skeleton h-96 rounded-[var(--radius-card)]" />}>
      <Sessions params={props.params} />
    </Suspense>
  );
}

/**
 * Every session in order. The open-source look draws them as a commit graph: done sessions are filled commits,
 * the live one pulses, the rest are hollow; the standard look is a plain timeline.
 */
async function Sessions({ params }: Pick<PageProps<"/e/[slug]/sessions">, "params">) {
  const { slug } = await params;
  const { event, access, features, theme } = await requireHubPart(slug, "sessions");
  const registrationId = access.kind === "none" ? null : access.registrationId;
  const [sessions, attended] = await Promise.all([listHubSessions(db, event.id), attendedSessionIds(db, registrationId)]);
  const now = new Date();
  const git = theme.skin === "git";
  const done = sessions.filter((s) => sessionState(s, now) === "ended").length;

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-end gap-3">
        <div className="flex-1">
          <h2 className="text-2xl font-medium">{git ? "Your journey" : "Sessions"}</h2>
          <p className="mt-1 text-ink-muted">
            {sessions.length ? `${done} of ${sessions.length} done.` : "Nothing scheduled yet."} Join opens 15 minutes before each session. Times are India time (IST).
          </p>
        </div>
        {registrationId && sessions.length > 0 && (
          <p className="rounded-full border-2 border-ink bg-white px-3 py-1 font-mono text-sm">
            Attended {attended.size}/{done || sessions.length}
          </p>
        )}
      </div>
      {sessions.length > 0 && (
        <ol className="relative space-y-4 pl-10 sm:pl-12">
          {/* The branch line. */}
          <span aria-hidden className={cn("absolute top-2 bottom-2 left-[15px] w-1 rounded-full sm:left-[19px]", git ? "bg-ink" : "bg-ink/20")} />
          {sessions.map((s, i) => {
            const state = sessionState(s, now);
            return (
              <li key={s.id} className="relative rise-in" style={{ ["--d" as string]: `${Math.min(i, 8) * 60}ms` }}>
                <span
                  aria-hidden
                  className={cn(
                    "absolute top-6 -left-10 grid size-8 place-items-center rounded-full border-[3px] border-ink font-mono text-xs font-bold sm:-left-12 sm:size-10",
                    state === "ended" ? (attended.has(s.id) ? "bg-g-green text-white" : "bg-ink text-white") : state === "live" ? "bg-g-red text-white" : "bg-white",
                  )}
                >
                  {state === "live" && <span className="absolute inset-0 rounded-full bg-g-red opacity-60 motion-safe:animate-ping" />}
                  <span className="relative">{attended.has(s.id) ? "✓" : i + 1}</span>
                </span>
                <SessionCard
                  session={s}
                  slug={slug}
                  eventTitle={event.title}
                  timezone={event.timezone}
                  attended={attended.has(s.id)}
                  canAttend={registrationId !== null}
                  attendancePoints={features.attendancePoints}
                  now={now}
                  feature={state === "live" || state === "joinable"}
                />
              </li>
            );
          })}
        </ol>
      )}
    </div>
  );
}
