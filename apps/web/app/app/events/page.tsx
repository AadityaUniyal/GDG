import type { Metadata } from "next";
import Link from "next/link";
import { Suspense } from "react";
import { formatEventDate } from "@gdg/core/lib/format";
import { db } from "@gdg/core/lib/db";
import { listPublicEvents, registrationState, seatsLeft } from "@gdg/core/modules/events";
import { listMyRegistrations } from "@gdg/core/modules/registrations";
import { KindChip, kindTone } from "@gdg/ui/ui/kind-chip";
import { cn } from "@gdg/ui/ui/cn";
import { Icon } from "@/components/icons";
import { PageHeader, Skeleton } from "@/components/pass/page-header";
import { getMember } from "@/lib/member";
import { EmptyState } from "@gdg/ui/ui/empty-state";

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
  const [events, regs] = await Promise.all([listPublicEvents(db, { when: "upcoming", now, limit: 30 }), listMyRegistrations(db, user.id)]);
  const mine = new Map(regs.filter((r) => r.status !== "cancelled").map((r) => [r.eventId, r]));

  if (events.length === 0) {
    return (
      <div className="pass-empty rounded-[var(--radius-card)] border-2 border-dashed border-ink px-6">
        <EmptyState title="Nothing on the calendar yet">The core team is cooking. Follow the chapter on Instagram for the first announcement.</EmptyState>
      </div>
    );
  }

  return (
    <ul className="grid gap-5 md:grid-cols-2">
      {events.map((e, i) => {
        const state = registrationState(e, now);
        const reg = mine.get(e.id);
        const left = seatsLeft(e.capacity, e.confirmedCount);
        const s = STATE[state] ?? STATE.closed;
        return (
          <li key={e.id} className={cn("rise-in flex flex-col rounded-[var(--radius-card)] border-2 border-ink bg-white p-5 shadow-tone transition-[translate,box-shadow] hover:-translate-y-0.5 hover:shadow-tone-lg", kindTone(e.kind))} style={{ animationDelay: `${i * 50}ms` }}>
            {/* Title strip in the event kind's colour; the card's shadow and Register button share it. */}
            <div className="-mx-5 -mt-5 flex flex-wrap items-center gap-2 rounded-t-[calc(var(--radius-card)-2px)] border-b-2 border-ink bg-(--tone-pastel) px-5 py-3">
              <KindChip kind={e.kind} />
              {reg ? (
                <span className="inline-flex items-center gap-1 rounded-full border-2 border-ink bg-ink px-2.5 py-0.5 text-xs font-medium text-white">
                  <Icon name="check" size={12} /> {reg.status === "confirmed" ? "You're going" : "Waitlisted"}
                </span>
              ) : (
                <span className={cn("rounded-full border-2 border-ink px-2.5 py-0.5 text-xs font-medium", s.tone)}>{s.label}</span>
              )}
            </div>
            <h2 className="mt-3 text-xl leading-snug font-medium">{e.title}</h2>
            <p className="mt-1 line-clamp-2 text-ink-muted">{e.summary}</p>
            <p className="mt-3 font-mono text-xs">{formatEventDate(e.startsAt, e.endsAt, e.timezone)}</p>
            <p className="mt-1 flex items-center gap-1 text-sm text-ink-muted">
              <Icon name="map" size={14} /> {e.isOnline ? "Online" : (e.venue ?? "Venue TBA")}
              {left !== null && state === "open" && !reg && <span className="ml-auto font-mono text-xs">{left === 0 ? (e.waitlistEnabled ? "Waitlist open" : "Full") : `${left} seats left`}</span>}
            </p>
            <div className="mt-auto pt-4">
              {reg?.status === "confirmed" ? (
                <Link href={`/app/tickets/${reg.id}`} className="press inline-flex min-h-11 items-center gap-2 rounded-full border-2 border-ink bg-white px-5 font-medium hover:bg-off-white [--press:var(--color-ink)]">
                  <Icon name="ticket" size={18} /> Your ticket
                </Link>
              ) : (
                // Registration lives on the event page (the site): a full navigation to another app.
                <a href={`/events/${e.slug}`} className={cn("press inline-flex min-h-11 items-center gap-2 rounded-full border-2 border-ink px-5 font-medium", state === "open" && !reg ? "bg-ink text-white" : "bg-white hover:bg-off-white [--press:var(--color-ink)]")}>
                  {state === "open" && !reg ? "Register" : "Details"} <Icon name="arrow" size={18} />
                </a>
              )}
            </div>
          </li>
        );
      })}
    </ul>
  );
}
