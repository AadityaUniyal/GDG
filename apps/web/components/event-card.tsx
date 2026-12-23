import Link from "next/link";
import { ViewTransition } from "react";
import type { EventKind } from "@gdg/core/db/schema";
import { Tilt } from "@gdg/ui/motion/tilt";
import { formatEventDate } from "@gdg/core/lib/format";
import { KindChip, kindTone } from "@gdg/ui/ui/kind-chip";
import { cn } from "@gdg/ui/ui/cn";
import { MonoLabel } from "@gdg/ui/ui/mono-label";

export type EventCardData = {
  slug: string;
  title: string;
  summary: string;
  kind: EventKind;
  startsAt: Date;
  endsAt: Date;
  timezone: string;
  venue: string | null;
  isOnline: boolean;
  capacity: number | null;
  status?: string;
};

/** View-transition names shared by the card and the event page, so title and chip morph between them. */
export const eventVt = {
  title: (slug: string) => `event-title-${slug}`,
  kind: (slug: string) => `event-kind-${slug}`,
};

export function EventCard({ event, headingLevel = "h3" }: { event: EventCardData; headingLevel?: "h2" | "h3" }) {
  const Heading = headingLevel;
  return (
    <Tilt className="h-full rounded-[var(--radius-card)]">
      {/* Coloured by the event's kind: a pastel title strip and a hard shadow in the same colour. */}
      <article className={cn("group relative flex h-full flex-col gap-3 rounded-[var(--radius-card)] border-2 border-ink bg-white p-6 shadow-tone transition-shadow duration-200 hover:shadow-tone-lg", kindTone(event.kind))}>
        <div className="-mx-6 -mt-6 mb-1 flex flex-wrap items-center gap-2 rounded-t-[calc(var(--radius-card)-2px)] border-b-2 border-ink bg-(--tone-pastel) bg-dots px-6 py-4">
          <ViewTransition name={eventVt.kind(event.slug)} share="morph" default="none">
            <KindChip kind={event.kind} />
          </ViewTransition>
          {event.status === "cancelled" && (
            <span className="rounded-full border-2 border-ink bg-g-red-text px-2.5 py-0.5 font-mono text-xs font-medium tracking-wide text-white uppercase">
              Cancelled
            </span>
          )}
        </div>
        <MonoLabel>{formatEventDate(event.startsAt, event.endsAt, event.timezone)}</MonoLabel>
        <ViewTransition name={eventVt.title(event.slug)} share="morph" default="none">
          <Heading className="text-xl font-medium">
            {/* The whole card is clickable via the stretched link; the heading is its accessible name. */}
            <Link href={`/events/${event.slug}`} className="after:absolute after:inset-0 after:rounded-[var(--radius-card)]">
              {event.title}
            </Link>
          </Heading>
        </ViewTransition>
        <p className="text-ink-muted">{event.summary}</p>
        <MonoLabel className="mt-auto flex items-center justify-between gap-2 pt-2">
          <span>
            {event.isOnline ? "Online" : (event.venue ?? "Venue TBA")}
            {event.capacity ? ` · ${event.capacity} seats` : ""}
          </span>
          <span aria-hidden="true" className="text-lg text-ink transition-transform duration-200 group-hover:translate-x-1">
            →
          </span>
        </MonoLabel>
      </article>
    </Tilt>
  );
}
