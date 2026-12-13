/** All event times are shown in the event's time zone (IST by default), never the viewer's. */
export function formatEventDate(start: Date, end: Date, timeZone = "Asia/Kolkata") {
  const day = new Intl.DateTimeFormat("en-IN", { weekday: "short", day: "numeric", month: "short", year: "numeric", timeZone });
  const time = new Intl.DateTimeFormat("en-IN", { hour: "2-digit", minute: "2-digit", hour12: false, timeZone });
  const sameDay = day.format(start) === day.format(end);
  const tz = timeZone === "Asia/Kolkata" ? "IST" : timeZone;
  return sameDay
    ? `${day.format(start)} · ${time.format(start)}–${time.format(end)} ${tz}`
    : `${day.format(start)} ${time.format(start)} → ${day.format(end)} ${time.format(end)} ${tz}`;
}
