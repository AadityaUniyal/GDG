/** Date labels for the event hub, always in the event's time zone (IST for our events). */
export function shortWhen(d: Date, timeZone = "Asia/Kolkata") {
  return new Intl.DateTimeFormat("en-IN", { weekday: "short", day: "numeric", month: "short", hour: "2-digit", minute: "2-digit", hour12: false, timeZone }).format(d);
}

export function dayLabel(isoDate: string) {
  // isoDate is a calendar date (YYYY-MM-DD); format it at noon UTC so no time zone shifts the day.
  return new Intl.DateTimeFormat("en-IN", { weekday: "short", day: "numeric", month: "short", timeZone: "UTC" }).format(new Date(`${isoDate}T12:00:00Z`));
}

/** "in 3 h", "2 days ago": coarse, for deadlines and "updated" labels. */
export function relative(d: Date, now: Date) {
  const diff = d.getTime() - now.getTime();
  const abs = Math.abs(diff);
  const fmt = new Intl.RelativeTimeFormat("en", { numeric: "auto" });
  if (abs < 3_600_000) return fmt.format(Math.round(diff / 60_000), "minute");
  if (abs < 86_400_000) return fmt.format(Math.round(diff / 3_600_000), "hour");
  return fmt.format(Math.round(diff / 86_400_000), "day");
}

/** Every calendar date (YYYY-MM-DD, IST) an event covers. */
export function eventDates(startsAt: Date, endsAt: Date) {
  const ist = (d: Date) => new Intl.DateTimeFormat("en-CA", { timeZone: "Asia/Kolkata", year: "numeric", month: "2-digit", day: "2-digit" }).format(d);
  const out: string[] = [];
  const last = ist(endsAt);
  for (let t = Date.parse(`${ist(startsAt)}T12:00:00Z`); out.length < 60; t += 86_400_000) {
    const day = new Date(t).toISOString().slice(0, 10);
    out.push(day);
    if (day >= last) break;
  }
  return out;
}
