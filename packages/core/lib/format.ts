/** All event times are shown in the event's time zone (IST by default), never the viewer's. */
export function formatEventDate(start: Date, end: Date, timeZone = "Asia/Kolkata") {
  const day = new Intl.DateTimeFormat("en-IN", { weekday: "short", day: "numeric", month: "short", year: "numeric", timeZone });
  const time = new Intl.DateTimeFormat("en-IN", { hour: "2-digit", minute: "2-digit", hour12: false, timeZone });
  const sameDay = day.format(start) === day.format(end);
  const tz = timeZone === "Asia/Kolkata" ? "IST" : timeZone;
  if (sameDay) return `${day.format(start)} · ${time.format(start)}–${time.format(end)} ${tz}`;
  // Multi-day: no weekdays, and the year once (twice only when the event crosses a new year), so the range fits on one
  // line in cards, tables and tickets: "22 Dec, 18:00 → 29 Dec 2026, 21:00 IST".
  const short = new Intl.DateTimeFormat("en-IN", { day: "numeric", month: "short", timeZone });
  const year = new Intl.DateTimeFormat("en-IN", { year: "numeric", timeZone });
  const sameYear = year.format(start) === year.format(end);
  const from = sameYear ? short.format(start) : `${short.format(start)} ${year.format(start)}`;
  return `${from}, ${time.format(start)} → ${short.format(end)} ${year.format(end)}, ${time.format(end)} ${tz}`;
}
