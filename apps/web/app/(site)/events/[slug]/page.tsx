import type { Metadata } from "next";
import { Countdown } from "@/components/events/countdown";
import { ShareButton } from "@/components/events/share-button";
import { siteUrl } from "@gdg/core/lib/site";
import { EventRecap } from "@/components/reels/from-the-room";
import { reelsForEvent } from "@/content/reels";
import Link from "next/link";
import { notFound } from "next/navigation";
import { Suspense, ViewTransition } from "react";
import { eventVt } from "@/components/event-card";
import { formatEventDate } from "@gdg/core/lib/format";
import { EventCover, lookTone, toLook } from "@gdg/ui/events/event-cover";
import { KindChip } from "@gdg/ui/ui/kind-chip";
import { cn } from "@gdg/ui/ui/cn";
import { MonoLabel } from "@gdg/ui/ui/mono-label";
import { getEvent, prepItems } from "@gdg/core/modules/events";
import { getEventResources } from "@gdg/core/modules/engagement";
import { LineIcon } from "@gdg/ui/ui/illustrations";
import { SeatPanel } from "./seat-panel";
import { resolveFeatures } from "@gdg/core/db/schema/event-settings";
import { googleCalendarUrl } from "@/lib/calendar";
import { connection } from "next/server";
import type { ReactNode } from "react";
import { getUserRoles } from "@gdg/core/lib/auth/rbac";
import { getCurrentUser } from "@gdg/core/lib/auth/session";
import { db } from "@gdg/core/lib/db";
import { getHubAccess } from "@gdg/core/modules/hub";

export async function generateMetadata({ params }: PageProps<"/events/[slug]">): Promise<Metadata> {
  const { slug } = await params;
  const event = await getEvent(slug);
  if (!event) return { title: "Event not found" };
  // openGraph replaces the root layout's object rather than merging with it, so repeat the site-wide fields.
  return {
    title: event.title,
    description: event.summary,
    openGraph: { type: "website", siteName: "GDG on Campus Graphic Era University", locale: "en_IN", title: event.title, description: event.summary ?? undefined },
  };
}

// No generateStaticParams: every event page is served as an App Shell, then cached per URL
// after its first visit (ISR with Cache Components). Admin edits revalidate the event's tag.
export default function EventPage(props: PageProps<"/events/[slug]">) {
  return (
    <div className="mx-auto max-w-6xl px-4 py-10 sm:px-6">
      <nav aria-label="Breadcrumb" className="text-sm">
        <Link href="/events" className="-my-2 inline-block py-2 underline underline-offset-4">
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
  const look = toLook(event.theme);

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
    // The page wears the organiser's colour family (the Console's "Look" step): the cover, the registration panel,
    // the agenda and the buttons all share it.
    <article className={cn("mt-6 grid gap-10 lg:grid-cols-[1fr_22rem]", lookTone(look))}>
      <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: JSON.stringify(jsonLd).replace(/</g, "\\u003c") }} />
      <div>
        <div className="overflow-hidden rounded-[var(--radius-card)] border-2 border-ink bg-white shadow-tone-lg">
          <EventCover look={look} label={event.title} className="h-44 border-b-2 border-ink sm:h-56">
            <ViewTransition name={eventVt.kind(event.slug)} share="morph" default="none">
              <KindChip kind={event.kind} onCover />
            </ViewTransition>
            {event.status !== "cancelled" && <Countdown startsAt={event.startsAt.toISOString()} endsAt={event.endsAt.toISOString()} />}
          </EventCover>
          <div className="p-6 sm:p-8">
            <ViewTransition name={eventVt.title(event.slug)} share="morph" default="none">
              <h1 className="text-4xl font-medium tracking-tight sm:text-5xl">{event.title}</h1>
            </ViewTransition>
            <MonoLabel className="mt-4 inline-block rounded-2xl border-2 border-ink bg-(--tone-pastel) px-3 py-1 text-ink">
              {formatEventDate(event.startsAt, event.endsAt, event.timezone)} · {event.isOnline ? "Online" : (event.venue ?? "Venue TBA")}
            </MonoLabel>
            <p className="mt-5 max-w-2xl text-lg">{event.summary}</p>
            {resolveFeatures(event.features).hub && (
              // The event's portal, for people with a confirmed pass and the team. Visitors register in the side panel.
              <Suspense fallback={null}>
              <ForParticipants eventId={event.id}>
              <Link
                href={`/e/${event.slug}`}
                className="mt-6 inline-flex min-h-11 items-center gap-2 rounded-full border-2 border-ink bg-g-yellow px-5 font-bold shadow-[4px_4px_0_0_var(--color-ink)] transition-[translate,box-shadow] duration-150 hover:-translate-y-0.5 hover:shadow-[6px_6px_0_0_var(--color-ink)] active:translate-x-1 active:translate-y-1 active:shadow-none"
              >
                Open the {event.title} portal <LineIcon name="arrow" size={18} />
              </Link>
              </ForParticipants>
              </Suspense>
            )}
          </div>
        </div>
        {/* Phase 1: render body_md through a sanitising Markdown renderer (DESIGN.md §12.2). */}
        {event.bodyMd && <div className="mt-6 whitespace-pre-line text-ink-muted">{event.bodyMd}</div>}

        {(event.level || event.topics.length > 0) && (
          <ul aria-label="Level and topics" className="mt-6 flex flex-wrap gap-2">
            {event.level && (
              <li className="rounded-full bg-g-green-pastel px-3 py-1 text-sm font-medium capitalize ring-1 ring-ink/15">{event.level}</li>
            )}
            {event.topics.map((t) => (
              <li key={t} className="rounded-full bg-white px-3 py-1 text-sm ring-1 ring-ink/15">
                {t}
              </li>
            ))}
          </ul>
        )}

        <EventRecap clips={reelsForEvent(event.slug)} />

        {/* What to prepare and the slides, code and recordings are for registered people; visitors get the overview and schedule. */}
        <Suspense fallback={null}>
          <ForParticipants eventId={event.id}>
            <PrepChecklist items={prepItems(event.prepMd)} />
            <Resources eventId={event.id} slug={event.slug} />
          </ForParticipants>
        </Suspense>

        {event.agenda.length > 0 && (
          <section aria-labelledby="agenda" className="mt-10">
            <h2 id="agenda" className="text-2xl font-medium">
              Agenda
            </h2>
            <ol className="mt-4 space-y-3">
              {event.agenda.map((s) => (
                <li key={s.id} className="rounded-[var(--radius-tile)] border-2 border-l-8 border-ink border-l-(--tone) bg-white p-4 shadow-tone">
                  <MonoLabel>
                    {formatEventDate(s.startsAt, s.endsAt, event.timezone)}
                    {s.room ? ` · ${s.room}` : ""}
                  </MonoLabel>
                  <p className="mt-1 font-medium">{s.title}</p>
                  {s.description && <p className="mt-1 text-sm">{s.description}</p>}
                  {s.speakers.length > 0 && (
                    <p className="text-sm text-ink-muted">{s.speakers.map((sp) => [sp.name, sp.org].filter(Boolean).join(", ")).join(" · ")}</p>
                  )}
                </li>
              ))}
            </ol>
          </section>
        )}
      </div>

      <aside aria-label="Registration" className="lg:sticky lg:top-24 lg:self-start">
        <Suspense fallback={<div className="h-48 skeleton rounded-[var(--radius-card)] border-2 border-ink" />}>
          <SeatPanel eventId={event.id} slug={event.slug} form={event.registrationForm} />
        </Suspense>
        {event.status !== "cancelled" && event.status !== "completed" && (
          <div className="mt-4 rounded-[var(--radius-tile)] border-2 border-ink bg-white p-4 shadow-tone">
            <p className="font-mono text-xs tracking-wide text-ink-muted uppercase">Add to your calendar</p>
            <div className="mt-3 grid grid-cols-2 gap-2">
              <a
                href={googleCalendarUrl(event)}
                target="_blank"
                rel="noopener noreferrer"
                className="flex min-h-11 items-center justify-center rounded-full border-2 border-ink bg-g-blue-pastel px-3 text-sm font-medium transition-transform hover:-translate-y-0.5"
              >
                Google
                <span className="sr-only"> Calendar (opens in a new tab)</span>
              </a>
              <a
                href={`/events/${event.slug}/calendar.ics`}
                download={`${event.slug}.ics`}
                className="flex min-h-11 items-center justify-center rounded-full border-2 border-ink bg-g-yellow-pastel px-3 text-sm font-medium transition-transform hover:-translate-y-0.5"
              >
                Apple / Outlook
                <span className="sr-only"> (downloads a calendar file)</span>
              </a>
            </div>
          </div>
        )}
        <ShareButton url={`${siteUrl}/events/${event.slug}`} title={event.title} className="mt-3 w-full" />
      </aside>
    </article>
  );
}

/**
 * Shows its children only to people with a confirmed pass for this event and to the event's team. Per-request, so it
 * sits in a Suspense boundary and the rest of the page stays a cached shell.
 */
async function ForParticipants({ eventId, children }: { eventId: string; children: ReactNode }) {
  await connection();
  const user = await getCurrentUser();
  if (!user) return null;
  const access = await getHubAccess(db, eventId, user.id, await getUserRoles(user.id));
  return access.kind === "none" ? null : <>{children}</>;
}

/** "Before you come": what to install or bring, so the session isn't spent on setup. */
function PrepChecklist({ items }: { items: string[] }) {
  if (items.length === 0) return null;
  return (
    <section aria-labelledby="prep" className="mt-10 rounded-[var(--radius-tile)] border-2 border-ink bg-g-yellow-pastel p-5 shadow-hard">
      <h2 id="prep" className="text-2xl font-medium">
        Before you come
      </h2>
      <ul className="mt-3 space-y-2">
        {items.map((item) => (
          <li key={item} className="flex gap-3">
            <span aria-hidden="true" className="mt-1 size-4 shrink-0 rounded border-2 border-ink bg-white" />
            {item}
          </li>
        ))}
      </ul>
    </section>
  );
}

const RESOURCE_LABEL: Record<string, string> = { slides: "Slides", code: "Code", recording: "Recording", doc: "Doc", link: "Link" };

async function Resources({ eventId, slug }: { eventId: string; slug: string }) {
  const resources = await getEventResources(eventId, slug);
  if (resources.length === 0) return null;
  return (
    <section aria-labelledby="resources" className="mt-10">
      <h2 id="resources" className="text-2xl font-medium">
        Resources
      </h2>
      <ul className="stagger mt-4 grid gap-3 sm:grid-cols-2">
        {resources.map((r) => (
          <li key={r.id}>
            <a
              href={r.url}
              target="_blank"
              rel="noopener noreferrer"
              className="group flex items-center gap-3 rounded-[var(--radius-tile)] border-2 border-ink bg-white p-4 transition-[translate,box-shadow] duration-200 hover:-translate-y-0.5 hover:shadow-tone"
            >
              <span className="rounded-full bg-(--tone-pastel) px-2 py-0.5 font-mono text-xs uppercase ring-1 ring-ink/15">{RESOURCE_LABEL[r.kind] ?? r.kind}</span>
              <span className="min-w-0 flex-1 truncate font-medium">{r.title}</span>
              <LineIcon name="arrow" size={18} className="shrink-0 transition-transform group-hover:translate-x-0.5" />
              <span className="sr-only">(opens in a new tab)</span>
            </a>
          </li>
        ))}
      </ul>
    </section>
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
