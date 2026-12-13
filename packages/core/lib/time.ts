/**
 * Time-zone helpers for <input type="datetime-local">, which has no zone. Admins type
 * wall-clock times in the EVENT's zone (IST by default), whatever zone their laptop is in.
 */

/** Offset of `timeZone` from UTC at `instant`, in minutes (IST → 330). */
function zoneOffsetMinutes(instant: Date, timeZone: string): number {
  const parts = new Intl.DateTimeFormat("en-US", {
    timeZone,
    hourCycle: "h23",
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
    hour: "2-digit",
    minute: "2-digit",
    second: "2-digit",
  }).formatToParts(instant);
  const get = (t: string) => Number(parts.find((p) => p.type === t)?.value);
  const asUtc = Date.UTC(get("year"), get("month") - 1, get("day"), get("hour"), get("minute"), get("second"));
  return Math.round((asUtc - instant.getTime()) / 60_000);
}

/** "2027-01-18T10:00" in `timeZone` → Date. Returns null for empty or malformed input. */
export function fromZonedInput(value: string | null | undefined, timeZone = "Asia/Kolkata"): Date | null {
  if (!value) return null;
  const m = /^(\d{4})-(\d{2})-(\d{2})T(\d{2}):(\d{2})$/.exec(value);
  if (!m) return null;
  const [, y, mo, d, h, mi] = m.map(Number);
  const guess = Date.UTC(y, mo - 1, d, h, mi);
  // Two passes handle zones with DST; one is enough for IST.
  let ts = guess - zoneOffsetMinutes(new Date(guess), timeZone) * 60_000;
  ts = guess - zoneOffsetMinutes(new Date(ts), timeZone) * 60_000;
  return new Date(ts);
}

/** Date → "2027-01-18T10:00" wall-clock in `timeZone`, for an input's defaultValue. */
export function toZonedInput(date: Date | null | undefined, timeZone = "Asia/Kolkata"): string {
  if (!date) return "";
  const local = new Date(date.getTime() + zoneOffsetMinutes(date, timeZone) * 60_000);
  return local.toISOString().slice(0, 16);
}
