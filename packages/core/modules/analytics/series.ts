/** Pure helpers that turn sparse SQL rows into evenly spaced chart series. Tested in tests/unit/progress.test.ts. */

const DAY = 86_400_000;
const IST = 330 * 60_000;

function istDate(d: Date) {
  return new Date(d.getTime() + IST);
}

function ymd(d: Date) {
  return d.toISOString().slice(0, 10);
}

/** Monday (IST) of the week containing `d`, as YYYY-MM-DD. */
export function weekStart(d: Date): string {
  const ist = istDate(d);
  const dow = (ist.getUTCDay() + 6) % 7; // Monday = 0
  return ymd(new Date(Date.UTC(ist.getUTCFullYear(), ist.getUTCMonth(), ist.getUTCDate() - dow)));
}

/** The last `weeks` week starts ending with the current week, each with its value or 0. */
export function fillWeeks(rows: { key: string; value: number }[], now: Date, weeks: number) {
  const map = new Map(rows.map((r) => [r.key, r.value]));
  const thisWeek = new Date(`${weekStart(now)}T00:00:00Z`);
  const out: { week: string; value: number }[] = [];
  for (let i = weeks - 1; i >= 0; i--) {
    const key = ymd(new Date(thisWeek.getTime() - i * 7 * DAY));
    out.push({ week: key, value: map.get(key) ?? 0 });
  }
  return out;
}

/** The last `days` IST dates ending today, oldest first. */
export function fillDays(now: Date, days: number): string[] {
  const today = istDate(now);
  const base = Date.UTC(today.getUTCFullYear(), today.getUTCMonth(), today.getUTCDate());
  return Array.from({ length: days }, (_, i) => ymd(new Date(base - (days - 1 - i) * DAY)));
}

/**
 * Percent change, or null when the baseline is too small to mean anything
 * (1 → 62 is "+6100%", which is noise, not a trend).
 */
export function pctChange(current: number, previous: number, minBase = 10): number | null {
  if (previous < Math.max(1, minBase)) return null;
  return Math.round(((current - previous) / previous) * 100);
}
