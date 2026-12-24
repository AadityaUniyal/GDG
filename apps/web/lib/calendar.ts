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

type IcsEvent = {
  title: string;
  summary?: string | null;
  slug: string;
  startsAt: Date;
  endsAt: Date;
  isOnline: boolean;
  venue: string | null;
  status: string;
};

/** RFC 5545 TEXT escaping: backslash, semicolon, comma and newlines. */
const escapeText = (v: string) => v.replace(/\\/g, "\\\\").replace(/;/g, "\\;").replace(/,/g, "\\,").replace(/\r?\n/g, "\\n");

/** Folds a content line at 75 octets (RFC 5545 §3.1), never splitting a UTF-8 character. */
function fold(line: string) {
  const enc = new TextEncoder();
  const out: string[] = [];
  let cur = "";
  let bytes = 0;
  for (const ch of line) {
    const n = enc.encode(ch).length;
    // Continuation lines start with a space, which counts toward their 75.
    if (bytes + n > (out.length === 0 ? 75 : 74)) {
      out.push(cur);
      cur = "";
      bytes = 0;
    }
    cur += ch;
    bytes += n;
  }
  out.push(cur);
  return out.join("\r\n ");
}

const utc = (d: Date) => d.toISOString().replace(/[-:]/g, "").replace(/\.\d{3}/, "");

/**
 * An .ics file for one event, for Apple Calendar, Outlook and anything else that isn't Google Calendar.
 * Times are UTC, so every calendar shows them in the reader's own time zone. `now` is the DTSTAMP.
 */
export function icsFile(e: IcsEvent, now: Date) {
  const url = `${siteUrl}/events/${e.slug}`;
  const host = new URL(siteUrl).hostname;
  const lines = [
    "BEGIN:VCALENDAR",
    "VERSION:2.0",
    "PRODID:-//GDG on Campus Graphic Era University//Events//EN",
    "CALSCALE:GREGORIAN",
    "METHOD:PUBLISH",
    "BEGIN:VEVENT",
    `UID:${e.slug}@${host}`,
    `DTSTAMP:${utc(now)}`,
    `DTSTART:${utc(e.startsAt)}`,
    `DTEND:${utc(e.endsAt)}`,
    `SUMMARY:${escapeText(e.title)}`,
    `DESCRIPTION:${escapeText(`${e.summary ?? ""}\n\nDetails and registration: ${url}`.trim())}`,
    `LOCATION:${escapeText(e.isOnline ? "Online" : (e.venue ?? "Graphic Era University, Dehradun"))}`,
    `URL:${url}`,
    `STATUS:${e.status === "cancelled" ? "CANCELLED" : "CONFIRMED"}`,
    "END:VEVENT",
    "END:VCALENDAR",
  ];
  return lines.map(fold).join("\r\n") + "\r\n";
}

/** Google Calendar link for one hub session. Its location is the hub's stable join link, which always opens the current Meet. */
export function sessionCalendarUrl(s: { title: string; eventTitle: string; slug: string; sessionId: string; startsAt: Date; endsAt: Date }) {
  const stamp = (d: Date) => d.toISOString().replace(/[-:]/g, "").replace(/\.\d{3}/, "");
  const join = `${siteUrl}/e/${s.slug}/join?s=${s.sessionId}`;
  const params = new URLSearchParams({
    action: "TEMPLATE",
    text: `${s.title} · ${s.eventTitle}`,
    dates: `${stamp(s.startsAt)}/${stamp(s.endsAt)}`,
    details: `Join from the event hub (sign in with your GDG account): ${join}`,
    location: join,
  });
  return `https://calendar.google.com/calendar/render?${params}`;
}
