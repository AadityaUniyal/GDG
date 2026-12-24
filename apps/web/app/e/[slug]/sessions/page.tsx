import { Suspense, type CSSProperties } from "react";
import { db } from "@gdg/core/lib/db";
import { attendedSessionIds, istDate, listHubSessions, sessionState } from "@gdg/core/modules/hub";
import { cn } from "@gdg/ui/ui/cn";
import { HubIcon } from "@/components/hub/icons";
import { JourneyTrack } from "@/components/hub/journey-track";
import { Pixel } from "@/components/hub/pixel";
import { SessionCard } from "@/components/hub/session-card";
import { dayLabel, eventDates } from "@/lib/hub-format";
import { requireHubPart } from "@/lib/hub";

export default function SessionsPage(props: PageProps<"/e/[slug]/sessions">) {
  return (
    <Suspense fallback={<div aria-busy="true" className="skeleton h-96 rounded-[var(--radius-card)]" />}>
      <Sessions params={props.params} />
    </Suspense>
  );
}

/**
 * Every session, day by day (board 05 and 08). The journey track on top shows the whole event as one line of
 * commits; under it each day with sessions is a commit node with its numbered folder cards.
 */
async function Sessions({ params }: Pick<PageProps<"/e/[slug]/sessions">, "params">) {
  const { slug } = await params;
  const { event, access, features, theme } = await requireHubPart(slug, "sessions");
  const registrationId = access.kind === "none" ? null : access.registrationId;
  const [sessions, attended] = await Promise.all([listHubSessions(db, event.id), attendedSessionIds(db, registrationId)]);
  const now = new Date();
  const git = theme.skin === "git";
  const today = istDate(now);
  const dates = eventDates(event.startsAt, event.endsAt);
  const done = sessions.filter((s) => sessionState(s, now) === "ended").length;
  const sessionDays = new Set(sessions.map((s) => istDate(s.startsAt)));
  const byDay = new Map<string, { s: (typeof sessions)[number]; n: number }[]>();
  sessions.forEach((s, i) => {
    const d = istDate(s.startsAt);
    byDay.set(d, [...(byDay.get(d) ?? []), { s, n: i + 1 }]);
  });

  return (
    <div className="space-y-8">
      <section className="rounded-[var(--radius-card)] border-2 border-ink bg-white p-5 shadow-hard md:p-6">
        <div className="flex flex-wrap items-start gap-3">
          <div className="min-w-0 flex-1">
            <h2 className="text-3xl font-bold tracking-tight">{git ? "Your journey" : "Sessions"}</h2>
            <p className="mt-1 text-ink-muted">Join opens 15 minutes before each session. Times are India time (IST).</p>
          </div>
          {sessions.length > 0 && (
            <div className="flex flex-wrap gap-2 text-sm font-medium">
              <span className="rounded-full border-2 border-ink bg-g-blue-pastel px-3 py-1 tabular-nums">
                {done} of {sessions.length} done
              </span>
              {registrationId && (
                <span className="flex items-center gap-1 rounded-full border-2 border-ink bg-g-green-pastel px-3 py-1 tabular-nums">
                  <HubIcon name="check" size={14} /> Attended {attended.size}
                  {done > 0 ? ` of ${done}` : ""}
                </span>
              )}
            </div>
          )}
        </div>
        {dates.length > 1 && (
          <div className="mt-6 border-t-2 border-dashed border-ink/20 pt-5">
            <JourneyTrack dates={dates} today={today} sessionDays={sessionDays} />
          </div>
        )}
      </section>

      {sessions.length === 0 ? (
        <div className="rounded-[var(--radius-card)] border-2 border-dashed border-ink bg-white p-6">
          <div className="flex items-center gap-4">
            <Pixel mood="sleepy" pose="head" size={56} className="hub-nap shrink-0" />
            <div>
              <p className="font-semibold">Nothing scheduled yet.</p>
              <p className="text-sm text-ink-muted">Sessions show here as soon as the organisers add them.</p>
            </div>
          </div>
          {git && (
            <pre className="mt-4 overflow-x-auto rounded-xl bg-ink px-4 py-3 font-mono text-xs leading-relaxed text-g-green-pastel">
              <span className="text-g-green">$</span> git log --sessions{"\n"}
              <span className="text-white/70">fatal: your current branch has no commits yet</span>
            </pre>
          )}
        </div>
      ) : (
        <ol className="relative space-y-8">
          {/* The branch line behind the day nodes: solid for the days walked, light ahead. */}
          <span aria-hidden="true" className="absolute top-4 bottom-4 left-[15px] w-1 rounded-full bg-ink/15" />
          {[...byDay.entries()].map(([day, items], di) => {
            const past = day < today;
            const isToday = day === today;
            const dayNo = dates.indexOf(day) + 1;
            return (
              <li key={day} className="relative pl-12 rise-in" style={{ "--d": `${Math.min(di, 6) * 70}ms` } as CSSProperties}>
                <span
                  aria-hidden="true"
                  className={cn(
                    "absolute top-0.5 left-0 grid size-8 place-items-center rounded-full border-[3px] border-ink text-xs font-bold",
                    past ? "bg-g-green text-white" : isToday ? "hub-breathe bg-g-yellow" : "bg-white",
                  )}
                >
                  {past ? <HubIcon name="check" size={14} /> : dayNo > 0 ? dayNo : "•"}
                </span>
                <h3 className="flex flex-wrap items-baseline gap-x-2 text-lg font-bold">
                  {dayLabel(day)}
                  <span className="text-sm font-medium text-ink-muted">
                    {dayNo > 0 ? `Day ${dayNo}` : ""}
                    {isToday ? " · today" : ""}
                  </span>
                </h3>
                <div className={cn("mt-3 grid gap-4", items.length > 1 && "lg:grid-cols-2")}>
                  {items.map(({ s, n }) => {
                    const state = sessionState(s, now);
                    return (
                      <SessionCard
                        key={s.id}
                        session={s}
                        number={n}
                        slug={slug}
                        eventTitle={event.title}
                        timezone={event.timezone}
                        attended={attended.has(s.id)}
                        canAttend={registrationId !== null}
                        attendancePoints={features.attendancePoints}
                        now={now}
                        feature={state === "live" || state === "joinable"}
                      />
                    );
                  })}
                </div>
              </li>
            );
          })}
        </ol>
      )}
    </div>
  );
}
