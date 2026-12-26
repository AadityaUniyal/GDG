import type { Metadata } from "next";
import Link from "next/link";
import { Suspense } from "react";
import { resolveFeatures } from "@gdg/core/db/schema";
import { formatEventDate } from "@gdg/core/lib/format";
import { db } from "@gdg/core/lib/db";
import { listPublicEvents, registrationState, seatsLeft } from "@gdg/core/modules/events";
import { listMyRegistrations } from "@gdg/core/modules/registrations";
import { listStaffedEvents } from "@gdg/core/modules/hub";
import { EventCover, lookTone, toLook } from "@gdg/ui/events/event-cover";
import { KindChip } from "@gdg/ui/ui/kind-chip";
import { cn } from "@gdg/ui/ui/cn";
import { Icon } from "@/components/icons";
import { PageHeader, Skeleton } from "@/components/pass/page-header";
import { getMember } from "@/lib/member";
import { EmptyState } from "@gdg/ui/ui/empty-state";
import { eventHref } from "@/lib/event-href";

export const metadata: Metadata = { title: "Events" };

export default function MemberEventsPage() {
  return (
    <div className="space-y-8">
      <PageHeader icon="calendar" tone="bg-g-blue-pastel" eyebrow="What's on" title="Events" />
      <Suspense fallback={<div className="grid gap-4 md:grid-cols-2" aria-busy="true">{[0, 1, 2, 3].map((i) => <Skeleton key={i} className="h-44" />)}</div>}>
        <Events />
      </Suspense>
    </div>
  );
}

const STATE: Record<string, { label: string; tone: string }> = {
  open: { label: "Registration open", tone: "bg-g-green-pastel" },
  not_open_yet: { label: "Opens soon", tone: "bg-g-blue-pastel" },
  closed: { label: "Registration closed", tone: "bg-off-white" },
  ended: { label: "Ended", tone: "bg-off-white" },
  cancelled: { label: "Cancelled", tone: "bg-g-red-pastel" },
};

async function Events() {
  const { user } = await getMember();
  const now = new Date();
  // Read per request (not the site's cached list): this page is personal, and the Console's edits must show up at once.
  const [events, regs, staffed] = await Promise.all([
    listPublicEvents(db, { when: "upcoming", now, limit: 30 }),
    listMyRegistrations(db, user.id),
    listStaffedEvents(db, user.id, now),
  ]);
  const mine = new Map(regs.filter((r) => r.status !== "cancelled").map((r) => [r.eventId, r]));

  return (
    <div className="space-y-8">
      {staffed.length > 0 && <TeamEvents events={staffed} />}
      {events.length === 0 ? (
        <div className="pass-empty rounded-[var(--radius-card)] border-2 border-dashed border-ink px-6">
          <EmptyState title="Nothing on the calendar yet">The core team is cooking. Follow the chapter on Instagram for the first announcement.</EmptyState>
        </div>
      ) : (
        <EventList events={events} mine={mine} now={now} />
      )}
    </div>
  );
}

/** Event staff (organisers and mentors of one event) reach their hub's team view from here. */
function TeamEvents({ events }: { events: Awaited<ReturnType<typeof listStaffedEvents>> }) {
  return (
    <section aria-labelledby="team-events" className="rounded-[var(--radius-card)] border-2 border-ink bg-g-yellow-pastel p-5 shadow-tone">
      <h2 id="team-events" className="text-xl font-medium">Events you help run</h2>
      <p className="mt-1 text-sm text-ink-muted">You&apos;re on the team for these. The team view has the organiser tools, review queue and points.</p>
      <ul className="mt-4 space-y-3">
        {events.map((e) => (
          <li key={e.id} className="flex flex-wrap items-center gap-3 rounded-2xl border-2 border-ink bg-white p-3">
            <div className="min-w-0 flex-1">
              <p className="font-medium">{e.title}</p>
              <p className="mt-0.5 font-mono text-xs">
                {formatEventDate(e.startsAt, e.endsAt, e.timezone)} · {e.role === "organiser" ? "Organiser" : "Mentor"}
                {e.status === "draft" && " · Draft"}
              </p>
            </div>
            <a href={`/e/${e.slug}/team`} className="press inline-flex min-h-11 items-center gap-2 rounded-full border-2 border-ink bg-ink px-5 font-medium text-white">
              Open the team view <Icon name="arrow" size={18} />
            </a>
          </li>
        ))}
      </ul>
    </section>
  );
}

function EventList({
  events,
  mine,
  now,
}: {
  events: Awaited<ReturnType<typeof listPublicEvents>>;
  mine: Map<string, Awaited<ReturnType<typeof listMyRegistrations>>[number]>;
  now: Date;
}) {
  return (
    <ul className="grid gap-5 md:grid-cols-2">
      {events.map((e, i) => {
        const state = registrationState(e, now);
        const reg = mine.get(e.id);
        const hub = resolveFeatures(e.features).hub;
        // Hub events take everyone who registers, so no seat counter (same as the event page).
        const left = hub ? null : seatsLeft(e.capacity, e.confirmedCount);
        const s = STATE[state] ?? STATE.closed;
        const look = toLook(e.theme);
        return (
          <li key={e.id} className={cn("rise-in flex flex-col overflow-hidden rounded-[var(--radius-card)] border-2 border-ink bg-white shadow-tone transition-[translate,box-shadow] hover:-translate-y-0.5 hover:shadow-tone-lg", lookTone(look))} style={{ animationDelay: `${i * 50}ms` }}>
            {/* The organiser's cover art; the card's shadow and Register button share its colour. */}
            <EventCover look={look} label={e.title} className="h-28 border-b-2 border-ink">
              <KindChip kind={e.kind} onCover />
              {reg ? (
                <span className="inline-flex items-center gap-1 rounded-full bg-ink px-2.5 py-1 text-xs font-medium text-white">
                  <Icon name="check" size={12} /> {reg.status === "confirmed" ? "Registered" : "Waitlisted"}
                </span>
              ) : (
                <span className="rounded-full border-2 border-ink bg-white px-2.5 py-0.5 text-xs font-medium">{s.label}</span>
              )}
            </EventCover>
            <div className="flex flex-1 flex-col p-5 pt-1">
              <h2 className="mt-3 text-xl leading-snug font-medium">{e.title}</h2>
              <p className="mt-1 line-clamp-2 text-ink-muted">{e.summary}</p>
              <p className="mt-3 font-mono text-xs">{formatEventDate(e.startsAt, e.endsAt, e.timezone)}</p>
              <p className="mt-1 flex items-center gap-1 text-sm text-ink-muted">
                <Icon name="map" size={14} /> {e.isOnline ? "Online" : (e.venue ?? "Venue TBA")}
                {left !== null && state === "open" && !reg && <span className="ml-auto font-mono text-xs">{left === 0 ? (e.waitlistEnabled ? "Waitlist open" : "Full") : `${left} seats left`}</span>}
              </p>
              <div className="mt-auto pt-4">
                {reg?.status === "confirmed" ? (
                  <div className="flex flex-wrap gap-2">
                    {hub && (
                      // The event's own portal: sessions, tasks and the leaderboard for people who are going.
                      <a href={`/e/${e.slug}`} className="press inline-flex min-h-11 items-center gap-2 rounded-full border-2 border-ink bg-g-green px-5 font-medium [--press:var(--color-ink)]">
                        Open the event portal <Icon name="arrow" size={18} />
                      </a>
                    )}
                    <Link href={`/app/tickets/${reg.id}`} className="press inline-flex min-h-11 items-center gap-2 rounded-full border-2 border-ink bg-white px-5 font-medium hover:bg-off-white [--press:var(--color-ink)]">
                      <Icon name="ticket" size={18} /> My GDG Pass
                    </Link>
                  </div>
                ) : (
                  // Registration lives in the event page's "How to join" section: a full navigation.
                  <a href={state === "open" && !reg ? `${eventHref(e)}#join` : eventHref(e)} className={cn("press inline-flex min-h-11 items-center gap-2 rounded-full border-2 border-ink px-5 font-medium", state === "open" && !reg ? "bg-ink text-white" : "bg-white hover:bg-off-white [--press:var(--color-ink)]")}>
                    {state === "open" && !reg ? "Register" : "Details"} <Icon name="arrow" size={18} />
                  </a>
                )}
              </div>
            </div>
          </li>
        );
      })}
    </ul>
  );
}
