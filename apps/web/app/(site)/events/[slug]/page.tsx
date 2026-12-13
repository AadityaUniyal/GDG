import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { Suspense, ViewTransition } from "react";
import { eventVt } from "@/components/event-card";
import { formatEventDate } from "@gdg/core/lib/format";
import { KindChip } from "@gdg/ui/ui/kind-chip";
import { MonoLabel } from "@gdg/ui/ui/mono-label";
import { getEvent } from "@gdg/core/modules/events";
import { SeatPanel } from "./seat-panel";

export async function generateMetadata({ params }: PageProps<"/events/[slug]">): Promise<Metadata> {
  const { slug } = await params;
  const event = await getEvent(slug);
  if (!event) return { title: "Event not found" };
  return { title: event.title, description: event.summary, openGraph: { title: event.title, description: event.summary } };
}

// No generateStaticParams: every event page is served as an App Shell, then cached per URL
// after its first visit (ISR with Cache Components). Admin edits revalidate the event's tag.
export default function EventPage(props: PageProps<"/events/[slug]">) {
  return (
    <div className="mx-auto max-w-6xl px-4 py-10 sm:px-6">
      <nav aria-label="Breadcrumb" className="text-sm">
        <Link href="/events" className="underline underline-offset-4">
          Events
        </Link>
      </nav>
      <Suspense fallback={<EventSkeleton />}>
        <EventDetails params={props.params} />
      </Suspense>
    </div>
  );
}

async function EventDetails({ params }: Pick<PageProps<"/events/[slug]">, "params">) {
  const { slug } = await params;
  const event = await getEvent(slug);
  if (!event) notFound();

  const jsonLd = {
    "@context": "https://schema.org",
    "@type": "Event",
    name: event.title,
    description: event.summary,
    startDate: event.startsAt.toISOString(),
    endDate: event.endsAt.toISOString(),
    eventStatus: event.status === "cancelled" ? "https://schema.org/EventCancelled" : "https://schema.org/EventScheduled",
    eventAttendanceMode: event.isOnline
      ? "https://schema.org/OnlineEventAttendanceMode"
      : "https://schema.org/OfflineEventAttendanceMode",
    location: event.isOnline
      ? { "@type": "VirtualLocation", url: event.externalUrl ?? undefined }
      : { "@type": "Place", name: event.venue ?? "Graphic Era University", address: "Dehradun, Uttarakhand, India" },
    organizer: { "@type": "Organization", name: "GDG on Campus Graphic Era University" },
    offers: { "@type": "Offer", price: 0, priceCurrency: "INR", availability: "https://schema.org/InStock" },
  };

  return (
    <article className="mt-6 grid gap-10 lg:grid-cols-[1fr_22rem]">
      <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: JSON.stringify(jsonLd).replace(/</g, "\\u003c") }} />
      <div>
        <ViewTransition name={eventVt.kind(event.slug)} share="morph" default="none">
          <KindChip kind={event.kind} />
        </ViewTransition>
        <ViewTransition name={eventVt.title(event.slug)} share="morph" default="none">
          <h1 className="mt-4 text-4xl font-medium tracking-tight sm:text-5xl">{event.title}</h1>
        </ViewTransition>
        <MonoLabel className="mt-4">
          {formatEventDate(event.startsAt, event.endsAt, event.timezone)} · {event.isOnline ? "Online" : (event.venue ?? "Venue TBA")}
        </MonoLabel>
        <p className="mt-6 text-lg">{event.summary}</p>
        {/* Phase 1: render body_md through a sanitising Markdown renderer (DESIGN.md §12.2). */}
        {event.bodyMd && <div className="mt-6 whitespace-pre-line text-ink-muted">{event.bodyMd}</div>}

        {event.agenda.length > 0 && (
          <section aria-labelledby="agenda" className="mt-10">
            <h2 id="agenda" className="text-2xl font-medium">
              Agenda
            </h2>
            <ol className="mt-4 space-y-3">
              {event.agenda.map((s) => (
                <li key={s.id} className="rounded-[var(--radius-tile)] border-2 border-ink p-4">
                  <MonoLabel>{formatEventDate(s.startsAt, s.endsAt, event.timezone)}</MonoLabel>
                  <p className="mt-1 font-medium">{s.title}</p>
                  {s.speakers.length > 0 && (
                    <p className="text-sm text-ink-muted">{s.speakers.map((sp) => [sp.name, sp.org].filter(Boolean).join(", ")).join(" · ")}</p>
                  )}
                </li>
              ))}
            </ol>
          </section>
        )}
      </div>

      <aside aria-label="Registration" className="lg:sticky lg:top-6 lg:self-start">
        <Suspense fallback={<div className="h-48 skeleton rounded-[var(--radius-card)] border-2 border-ink" />}>
          <SeatPanel eventId={event.id} slug={event.slug} form={event.registrationForm} />
        </Suspense>
      </aside>
    </article>
  );
}

function EventSkeleton() {
  return (
    <div className="mt-6 space-y-4" aria-busy="true" aria-label="Loading event">
      <div className="h-8 w-32 skeleton rounded-full" />
      <div className="h-12 w-3/4 skeleton rounded-xl" />
      <div className="h-24 w-full skeleton rounded-xl" />
    </div>
  );
}
