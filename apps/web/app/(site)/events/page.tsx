import type { Metadata } from "next";
import { connection } from "next/server";
import { Suspense, type CSSProperties } from "react";
import { EventCard } from "@/components/event-card";
import { eventHref } from "@/lib/event-href";
import { Countdown } from "@gdg/ui/events/countdown";
import { EventsExplorer, type ExplorerItem } from "@/components/events/events-explorer";
import { StartedText } from "@/components/events/started-text";
import { NoEventsYet } from "@/components/events/no-events";
import { formatEventDate } from "@gdg/core/lib/format";
import { Magnetic } from "@gdg/ui/motion/magnetic";
import { PointerSection } from "@gdg/ui/motion/pointer-section";
import { ButtonLink } from "@gdg/ui/ui/button";
import { HalfDiscMotif, LineIcon, SquiggleMotif, StarMotif } from "@gdg/ui/ui/illustrations";
import { KindChip, kindLabel } from "@gdg/ui/ui/kind-chip";
import { MonoLabel } from "@gdg/ui/ui/mono-label";
import { googleCalendarUrl as calendarUrl } from "@/lib/calendar";
import { getPastEvents, getSeats, getUpcomingEvents, registrationState, seatsLeft, type PublicEvent } from "@gdg/core/modules/events";

export const metadata: Metadata = {
  title: "Events",
  description: "Upcoming and past workshops, study jams, talks and hackathons by GDG on Campus Graphic Era University.",
};


/** Seats + registration state are live (not cached for hours like the list), so they stream in. */
async function SeatMeter({ event }: { event: PublicEvent }) {
  await connection();
  const seats = await getSeats(event.id);
  const now = new Date();
  const raw = registrationState(event, now);
  // Registration that never opened before the start won't open now: say closed, not "opens soon".
  const state = raw === "not_open_yet" && now >= event.startsAt ? "closed" : raw;
  const confirmed = seats?.confirmedCount ?? event.confirmedCount;
  const left = seatsLeft(event.capacity, confirmed);
  const label =
    state === "open"
      ? left === null
        ? "Registration open · unlimited seats"
        : left === 0
          ? event.waitlistEnabled
            ? "Full · waitlist open"
            : "Full"
          : `Registration open · ${left} of ${event.capacity} seats left`
      : state === "not_open_yet"
        ? event.registrationOpensAt
          ? // timeZoneName prints the event's own zone ("IST" for Asia/Kolkata) instead of assuming IST.
            `Registration opens ${new Intl.DateTimeFormat("en-IN", { day: "numeric", month: "short", hour: "2-digit", minute: "2-digit", hour12: false, timeZone: event.timezone, timeZoneName: "short" }).format(event.registrationOpensAt)}`
          : "Registration opens soon"
        : state === "closed"
          ? "Registration closed"
          : "Registration unavailable";
  const pct = event.capacity ? Math.min(100, Math.round((confirmed / event.capacity) * 100)) : null;
  return (
    <div>
      <p className="font-mono text-sm font-medium">{label}</p>
      {pct !== null && (
        <div className="mt-2 h-4 overflow-hidden rounded-full border-2 border-ink bg-white" aria-hidden="true">
          <div className="draw-x h-full rounded-full bg-g-green" style={{ width: `${pct}%` }} />
        </div>
      )}
    </div>
  );
}

function Featured({ event }: { event: PublicEvent }) {
  return (
    <section aria-labelledby="featured-title" className="relative">
      <div className="pop-in relative overflow-hidden rounded-[2rem] border-2 border-ink bg-white shadow-hard-lg" style={{ "--d": "120ms" } as CSSProperties}>
        <div className="grid lg:grid-cols-[1.3fr_1fr]">
          <div className="relative p-6 sm:p-10">
            <div className="flex flex-wrap items-center gap-3">
              <span className="rounded-full border-2 border-ink bg-g-red-text px-3 py-1 font-mono text-xs font-bold tracking-wider text-white uppercase">
                <StartedText at={event.startsAt.toISOString()} before="Next up" after="On now" />
              </span>
              <KindChip kind={event.kind} />
            </div>
            <h2 id="featured-title" className="mt-5 text-4xl font-medium tracking-tight sm:text-5xl">
              {event.title}
            </h2>
            {event.summary && <p className="mt-4 max-w-xl text-lg text-ink-muted">{event.summary}</p>}
            <dl className="mt-6 grid gap-3 sm:grid-cols-2">
              <div className="flex items-start gap-3">
                <dt className="sr-only">When</dt>
                <span aria-hidden="true" className="grid size-9 shrink-0 place-items-center rounded-full border-2 border-ink bg-g-blue-pastel">🗓️</span>
                <dd className="pt-1.5 text-[15px] font-medium">{formatEventDate(event.startsAt, event.endsAt, event.timezone)}</dd>
              </div>
              <div className="flex items-start gap-3">
                <dt className="sr-only">Where</dt>
                <span aria-hidden="true" className="grid size-9 shrink-0 place-items-center rounded-full border-2 border-ink bg-g-yellow-pastel">📍</span>
                <dd className="pt-1.5 text-[15px] font-medium">{event.isOnline ? "Online" : (event.venue ?? "Venue to be announced")}</dd>
              </div>
            </dl>
            <div className="mt-8 flex flex-wrap gap-3">
              <Magnetic>
                <ButtonLink href={eventHref(event)} size="lg" variant="pop" className="group/cta">
                  View & register
                  <LineIcon name="arrow" size={20} className="transition-transform group-hover/cta:translate-x-1" />
                </ButtonLink>
              </Magnetic>
              <Magnetic>
                <ButtonLink href={calendarUrl(event)} size="lg" variant="secondary" target="_blank" rel="noopener noreferrer">
                  Add to Google Calendar
                </ButtonLink>
              </Magnetic>
            </div>
          </div>

          <div className="relative flex flex-col justify-center gap-6 border-t-2 border-ink bg-g-blue-pastel p-6 sm:p-10 lg:border-t-0 lg:border-l-2">
            <div aria-hidden="true" className="absolute inset-0 bg-dots" />
            <StarMotif size={44} className="absolute top-5 right-6 animate-spin-slow" />
            <div className="relative">
              <MonoLabel>
                <StartedText at={event.startsAt.toISOString()} before="Starts in" after="Status" />
              </MonoLabel>
              <Countdown to={event.startsAt.toISOString()} endsAt={event.endsAt.toISOString()} className="mt-3" />
            </div>
            <div className="relative">
              <Suspense fallback={<p className="font-mono text-sm text-ink-muted">Checking seats…</p>}>
                <SeatMeter event={event} />
              </Suspense>
            </div>
          </div>
        </div>
      </div>
    </section>
  );
}

const searchText = (e: PublicEvent) => [e.title, e.summary, e.venue, kindLabel(e.kind), e.isOnline ? "online" : "", ...e.topics].join(" ").toLowerCase();
const facets = (e: PublicEvent) => ({ level: e.level, topics: e.topics, hasResources: e.resourceCount > 0 });

export default async function EventsPage() {
  const [upcoming, past] = await Promise.all([getUpcomingEvents(), getPastEvents()]);
  // A cancelled event stays listed (with a "Cancelled" chip) but is never featured as "Next up".
  const next = upcoming.find((e) => e.status !== "cancelled");
  const rest = upcoming.filter((e) => e !== next);
  const listed = [...rest, ...past];

  const items: ExplorerItem[] = [
    ...rest.map((e) => ({ id: e.id, kind: e.kind, when: "upcoming" as const, text: searchText(e), ...facets(e) })),
    ...past.map((e) => ({ id: e.id, kind: e.kind, when: "past" as const, text: searchText(e), ...facets(e) })),
  ];
  const cards = Object.fromEntries(listed.map((e) => [e.id, <EventCard key={e.id} event={{ ...e, summary: e.summary ?? "" }} />]));

  return (
    <>
      <PointerSection aria-labelledby="events-title" className="relative overflow-hidden border-b-2 border-ink bg-g-green-pastel">
        <div aria-hidden="true" className="absolute inset-0 bg-dots" />
        <div aria-hidden="true" className="absolute inset-0 bg-dots-spot" />
        <div aria-hidden="true" className="parallax absolute top-8 right-[6%] hidden md:block" style={{ "--depth": "16px" } as CSSProperties}>
          <HalfDiscMotif size={84} color="#f9ab00" />
        </div>
        <div aria-hidden="true" className="parallax absolute bottom-2 left-[2%] hidden lg:block" style={{ "--depth": "-12px" } as CSSProperties}>
          <SquiggleMotif color="#4285f4" />
        </div>

        <div className="relative mx-auto max-w-6xl px-4 pt-12 pb-12 sm:px-6">
          <MonoLabel className="rise-in">{"// the calendar"}</MonoLabel>
          <h1 id="events-title" className="rise-in mt-2 text-5xl font-medium tracking-tight sm:text-6xl" style={{ "--d": "80ms" } as CSSProperties}>
            Come <span className="marker marker-draw">build</span> with us
          </h1>
          <p className="rise-in mt-4 max-w-xl text-lg text-ink-muted" style={{ "--d": "160ms" } as CSSProperties}>
            {upcoming.length
              ? `${upcoming.length} event${upcoming.length === 1 ? "" : "s"} coming up, ${past.length} in the archive. Every one is open to every student.`
              : past.length
                ? "Nothing on the calendar right now. Browse the archive below, or follow us so you hear first."
                : "Workshops, study jams and hackathons for every student. The first ones are on the way."}
          </p>

          <div className="mt-10">{next ? <Featured event={next} /> : null}</div>
        </div>
      </PointerSection>

      <div className="mx-auto max-w-6xl px-4 py-14 sm:px-6">
        <h2 className="sr-only">Browse events</h2>
        {items.length ? (
          <EventsExplorer items={items} cards={cards} />
        ) : (
          next ? (
            <p className="text-ink-muted">That&apos;s the only event for now. More soon!</p>
          ) : (
            <div className="rounded-[var(--radius-card)] border-2 border-dashed border-ink px-6">
              <NoEventsYet title="The first events are being planned" />
            </div>
          )
        )}
      </div>
    </>
  );
}
