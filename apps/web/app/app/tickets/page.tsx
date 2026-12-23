import type { Metadata } from "next";
import Link from "next/link";
import { Suspense } from "react";
import { formatEventDate } from "@gdg/core/lib/format";
import { db } from "@gdg/core/lib/db";
import { cancelAction, listMyRegistrations } from "@gdg/core/modules/registrations";
import { KindChip } from "@gdg/ui/ui/kind-chip";
import { cn } from "@gdg/ui/ui/cn";
import { Icon } from "@/components/icons";
import { PageHeader, Skeleton } from "@/components/pass/page-header";
import { getMember } from "@/lib/member";
import { CancelButton } from "../cancel-button";
import { ButtonLink } from "@gdg/ui/ui/button";
import { EmptyState } from "@gdg/ui/ui/empty-state";

export const metadata: Metadata = { title: "Tickets" };

export default function TicketsPage() {
  return (
    <div className="space-y-8">
      <PageHeader icon="ticket" tone="bg-g-blue-pastel" eyebrow="Your wallet" title="Tickets">
        <Link href="/app/events" className="press inline-flex min-h-11 items-center gap-2 rounded-full border-2 border-ink bg-white px-5 font-medium hover:bg-off-white [--press:var(--color-ink)]">
          Find events <Icon name="arrow" size={18} />
        </Link>
      </PageHeader>
      <Suspense fallback={<div className="space-y-4" aria-busy="true">{[0, 1].map((i) => <Skeleton key={i} className="h-40" />)}</div>}>
        <Tickets />
      </Suspense>
    </div>
  );
}

const STUB_TONES = ["bg-g-blue-pastel", "bg-g-yellow-pastel", "bg-g-green-pastel", "bg-g-red-pastel"];

async function Tickets() {
  const { user } = await getMember();
  const now = new Date();
  const regs = await listMyRegistrations(db, user.id);
  const upcoming = regs.filter((r) => r.status !== "cancelled" && r.event.endsAt >= now).reverse();
  const past = regs.filter((r) => r.event.endsAt < now && r.status !== "cancelled");

  return (
    <>
      <section aria-labelledby="upcoming">
        <h2 id="upcoming" className="font-mono text-sm text-ink-muted uppercase">
          Upcoming · {upcoming.length}
        </h2>
        {upcoming.length === 0 ? (
          <div className="pass-empty mt-3 rounded-[var(--radius-card)] border-2 border-dashed border-ink px-6">
            <EmptyState
              title="No upcoming tickets"
              action={
                <ButtonLink href="/app/events" variant="pop">
                  Browse events
                </ButtonLink>
              }
            >
              Register for an event and your ticket appears here, with its QR code for check-in.
            </EmptyState>
          </div>
        ) : (
          <ul className="mt-3 grid gap-5 md:grid-cols-2">
            {upcoming.map((r, i) => {
              const confirmed = r.status === "confirmed";
              return (
                <li key={r.id} className="rise-in" style={{ animationDelay: `${i * 70}ms` }}>
                  <div className="flex overflow-hidden rounded-[var(--radius-tile)] border-2 border-ink bg-white shadow-tone">
                    <div className="min-w-0 flex-1 p-5">
                      <div className="flex flex-wrap items-center gap-2">
                        <KindChip kind={r.event.kind} />
                        <span className={cn("rounded-full border-2 border-ink px-2.5 py-0.5 text-xs font-medium", confirmed ? "bg-g-green-pastel" : "bg-g-yellow-pastel")}>
                          {confirmed ? "Confirmed" : "Waitlisted"}
                        </span>
                      </div>
                      <h3 className="mt-3 text-lg leading-snug font-medium">{r.event.title}</h3>
                      <p className="mt-1 font-mono text-xs text-ink-muted">{formatEventDate(r.event.startsAt, r.event.endsAt, r.event.timezone)}</p>
                      <p className="mt-1 flex items-center gap-1 text-sm text-ink-muted">
                        <Icon name="map" size={14} /> {r.event.isOnline ? "Online" : (r.event.venue ?? "Venue TBA")}
                      </p>
                      {/* "Upcoming" includes events that are running (endsAt >= now); once doors open, cancelling is no longer offered. */}
                      {!r.checkedInAt && r.event.startsAt > now && (
                        <div className="mt-2">
                          <CancelButton cancel={cancelAction.bind(null, r.id, r.eventId)} />
                        </div>
                      )}
                    </div>
                    <div className={cn("relative grid w-28 shrink-0 place-items-center border-l-2 border-dashed border-ink p-3 text-center", STUB_TONES[i % 4])}>
                      {confirmed ? (
                        <Link href={`/app/tickets/${r.id}`} className="flex flex-col items-center gap-2 font-medium">
                          <span className="grid size-14 place-items-center rounded-xl border-2 border-ink bg-white">
                            <Icon name="ticket" size={26} />
                          </span>
                          <span className="text-sm leading-tight">Show QR</span>
                        </Link>
                      ) : (
                        <span className="text-sm font-medium">We&apos;ll email you if a seat opens</span>
                      )}
                    </div>
                  </div>
                </li>
              );
            })}
          </ul>
        )}
      </section>

      <section aria-labelledby="past">
        <h2 id="past" className="font-mono text-sm text-ink-muted uppercase">
          Past · {past.length}
        </h2>
        {past.length === 0 ? (
          <p className="mt-3 text-ink-muted">Events you&apos;ve been to will be listed here.</p>
        ) : (
          <ul className="mt-3 divide-y-2 divide-ink/10 rounded-[var(--radius-tile)] border-2 border-ink bg-white shadow-tone">
            {past.map((r) => (
              <li key={r.id} className="flex flex-wrap items-center justify-between gap-3 px-5 py-4">
                <div className="min-w-0">
                  <p className="font-medium">{r.event.title}</p>
                  <p className="font-mono text-xs text-ink-muted">{formatEventDate(r.event.startsAt, r.event.endsAt, r.event.timezone)}</p>
                </div>
                {r.checkedInAt ? (
                  <span className="inline-flex items-center gap-1 rounded-full border-2 border-ink bg-g-green-pastel px-3 py-0.5 text-sm font-medium">
                    <Icon name="check" size={14} /> Attended · +50 XP
                  </span>
                ) : r.status === "waitlisted" ? (
                  // Never got off the waitlist: they couldn't have attended, so this isn't a no-show.
                  <span className="rounded-full border-2 border-ink/30 px-3 py-0.5 text-sm text-ink-muted">Didn&apos;t get a seat</span>
                ) : (
                  <span className="rounded-full border-2 border-ink/30 px-3 py-0.5 text-sm text-ink-muted">Missed</span>
                )}
              </li>
            ))}
          </ul>
        )}
      </section>
    </>
  );
}
