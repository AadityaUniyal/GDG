import Link from "next/link";
import type { EventStatus } from "@gdg/core/db/schema";
import { cn } from "@gdg/ui/ui/cn";
import { EventStatusBadge } from "./status-badge";

const tabs = [
  { key: "details", label: "Details", href: (id: string) => `/admin/events/${id}` },
  { key: "form", label: "Form", href: (id: string) => `/admin/events/${id}/form` },
  { key: "extras", label: "Extras", href: (id: string) => `/admin/events/${id}/extras` },
  { key: "registrations", label: "Registrations", href: (id: string) => `/admin/events/${id}/registrations` },
  { key: "checkin", label: "Check-in", href: (id: string) => `/admin/checkin/${id}` },
  { key: "report", label: "Report", href: (id: string) => `/admin/events/${id}/report` },
] as const;

export function EventWorkspaceHeader({
  event,
  active,
}: {
  event: { id: string; slug: string; title: string; status: EventStatus };
  active: (typeof tabs)[number]["key"];
}) {
  return (
    <div>
      <nav aria-label="Breadcrumb" className="text-sm">
        <Link href="/admin/events" className="underline underline-offset-4">Events</Link> › {event.title}
      </nav>
      <div className="mt-2 flex flex-wrap items-center gap-3">
        <h1 className="text-3xl font-medium sm:text-4xl">{event.title}</h1>
        <EventStatusBadge status={event.status} />
      </div>
      <nav aria-label="Event sections" className="mt-5 flex flex-wrap gap-2 border-b-2 border-ink pb-3">
        {tabs.map((t) => (
          <Link
            key={t.key}
            href={t.href(event.id)}
            aria-current={t.key === active ? "page" : undefined}
            className={cn(
              "rounded-full border-2 px-4 py-1.5 font-medium",
              t.key === active ? "border-ink bg-ink text-white" : "border-transparent hover:bg-off-white",
            )}
          >
            {t.label}
          </Link>
        ))}
        {event.status !== "draft" && (
          <Link href={`/events/${event.slug}`} className="ml-auto rounded-full px-4 py-1.5 font-medium underline underline-offset-4">
            Public page ↗
          </Link>
        )}
      </nav>
    </div>
  );
}
