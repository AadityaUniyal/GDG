import { siteUrl } from "@gdg/core/lib/site";

/** Google Calendar "add event" link, built from public fields only. */
export function googleCalendarUrl(e: { title: string; summary?: string | null; slug: string; startsAt: Date; endsAt: Date; isOnline: boolean; venue: string | null }) {
  const stamp = (d: Date) => d.toISOString().replace(/[-:]/g, "").replace(/\.\d{3}/, "");
  const params = new URLSearchParams({
    action: "TEMPLATE",
    text: e.title,
    dates: `${stamp(e.startsAt)}/${stamp(e.endsAt)}`,
    details: `${e.summary ?? ""}\n\nDetails and registration: ${siteUrl}/events/${e.slug}`.trim(),
    location: e.isOnline ? "Online" : (e.venue ?? ""),
  });
  return `https://calendar.google.com/calendar/render?${params}`;
}
