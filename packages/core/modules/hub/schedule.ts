/**
 * Pure time rules for the event hub: which day banner shows, and what state a live session is in.
 * No database access, so they are unit-tested directly. Banners switch at 00:00 in India (IST).
 */
import type { EventDaySlot } from "@gdg/core/db/schema";

const IST = "Asia/Kolkata";

/** Calendar date in India for an instant, as "YYYY-MM-DD". */
export function istDate(at: Date): string {
  // en-CA formats as YYYY-MM-DD.
  return new Intl.DateTimeFormat("en-CA", { timeZone: IST, year: "numeric", month: "2-digit", day: "2-digit" }).format(at);
}

export type BannerRow = { slot: EventDaySlot; day: string | null };

/**
 * The banner to show at `now`: the row for today's IST date; before the event's first day, the "before" banner;
 * after its last day, the "after" banner. On an event day with no row yet, the most recent earlier day carries on,
 * so a missed edit never leaves the hub without a banner.
 */
export function pickBanner<T extends BannerRow>(rows: T[], event: { startsAt: Date; endsAt: Date }, now: Date): T | null {
  const today = istDate(now);
  const first = istDate(event.startsAt);
  const last = istDate(event.endsAt);
  const before = rows.find((r) => r.slot === "before") ?? null;
  const after = rows.find((r) => r.slot === "after") ?? null;
  const days = rows.filter((r): r is T & { day: string } => r.slot === "day" && r.day !== null).sort((a, b) => a.day.localeCompare(b.day));

  if (today < first) return before ?? days[0] ?? null;
  if (today > last) return after ?? days.at(-1) ?? null;
  const exact = days.find((d) => d.day === today);
  if (exact) return exact;
  const earlier = days.filter((d) => d.day < today).at(-1);
  return earlier ?? before ?? days[0] ?? null;
}

/** "Day 3 of 8" for an IST date inside the event, else null. */
export function eventDayNumber(event: { startsAt: Date; endsAt: Date }, now: Date): { day: number; of: number } | null {
  const toUtcDay = (d: string) => Date.UTC(Number(d.slice(0, 4)), Number(d.slice(5, 7)) - 1, Number(d.slice(8, 10))) / 86_400_000;
  const first = toUtcDay(istDate(event.startsAt));
  const last = toUtcDay(istDate(event.endsAt));
  const today = toUtcDay(istDate(now));
  if (today < first || today > last) return null;
  return { day: today - first + 1, of: last - first + 1 };
}

/** The Join button appears this long before a session starts. */
export const JOIN_EARLY_MS = 15 * 60_000;
/** "I'm here" stays open this long after a session ends. */
export const ATTEND_GRACE_MS = 30 * 60_000;

export type SessionState = "upcoming" | "joinable" | "live" | "ended";

type SessionTiming = { startsAt: Date; endsAt: Date; liveOverride: boolean | null };

/** Where a session stands at `now`. The organiser's override wins over the clock. */
export function sessionState(s: SessionTiming, now: Date): SessionState {
  if (s.liveOverride === true) return "live";
  const t = now.getTime();
  if (s.liveOverride === false) return t < s.startsAt.getTime() ? "upcoming" : "ended";
  if (t >= s.endsAt.getTime()) return "ended";
  if (t >= s.startsAt.getTime()) return "live";
  if (t >= s.startsAt.getTime() - JOIN_EARLY_MS) return "joinable";
  return "upcoming";
}

/** Whether "I'm here" can be tapped: while live, and for a short grace period after the end. */
export function canMarkAttendance(s: SessionTiming, now: Date): boolean {
  if (s.liveOverride === true) return true;
  if (s.liveOverride === false) return false;
  const t = now.getTime();
  return t >= s.startsAt.getTime() && t < s.endsAt.getTime() + ATTEND_GRACE_MS;
}

/** The session the Home card is about: the live one, else the next one, else the last one that ended. */
export function featuredSession<T extends SessionTiming>(sessions: T[], now: Date): T | null {
  const sorted = [...sessions].sort((a, b) => a.startsAt.getTime() - b.startsAt.getTime());
  const live = sorted.find((s) => sessionState(s, now) === "live");
  if (live) return live;
  const next = sorted.find((s) => sessionState(s, now) !== "ended");
  return next ?? sorted.at(-1) ?? null;
}
