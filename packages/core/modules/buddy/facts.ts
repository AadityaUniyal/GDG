/**
 * What the buddy bot knows: a small, public-only snapshot of the chapter (events, organizers,
 * how things work). Pure types and helpers so the prompt and the scripted fallback can be tested.
 */
import type { EventKind } from "@gdg/core/db/schema";
import { formatEventDate } from "@gdg/core/lib/format";
import { registrationState, seatsLeft, type RegistrationState } from "@gdg/core/modules/events/policies";

export const BUDDY_NAME = "Byte";
export const INSTAGRAM_URL = "https://www.instagram.com/gdg.geu";

export type BuddyEvent = {
  title: string;
  slug: string;
  kind: EventKind;
  when: string;
  where: string;
  summary: string | null;
  state: RegistrationState;
  seatsLeft: number | null;
  /** False when a full event takes no waitlist (Byte must not promise one). */
  waitlistEnabled?: boolean;
};

export type BuddyFacts = {
  /** e.g. "Sunday, 13 December 2026" in IST. */
  today: string;
  upcoming: BuddyEvent[];
  past: Pick<BuddyEvent, "title" | "slug" | "kind" | "when">[];
  organizers: { name: string; title: string }[];
};

type EventRow = {
  title: string;
  slug: string;
  kind: EventKind;
  summary: string | null;
  status: Parameters<typeof registrationState>[0]["status"];
  startsAt: Date;
  endsAt: Date;
  timezone: string;
  venue: string | null;
  isOnline: boolean;
  capacity: number | null;
  confirmedCount: number;
  registrationOpensAt: Date | null;
  registrationClosesAt: Date | null;
  waitlistEnabled?: boolean;
};

export function toBuddyEvent(e: EventRow, now: Date): BuddyEvent {
  return {
    title: e.title,
    slug: e.slug,
    kind: e.kind,
    when: formatEventDate(e.startsAt, e.endsAt, e.timezone),
    where: e.isOnline ? "Online" : (e.venue ?? "Venue to be announced"),
    summary: e.summary,
    state: registrationState(e, now),
    seatsLeft: seatsLeft(e.capacity, e.confirmedCount),
    waitlistEnabled: e.waitlistEnabled ?? true,
  };
}

export function todayIst(now: Date) {
  return new Intl.DateTimeFormat("en-IN", { weekday: "long", day: "numeric", month: "long", year: "numeric", timeZone: "Asia/Kolkata" }).format(now);
}

/** "registration open · 2 seats left", in words a student would use. */
export function stateLabel(e: Pick<BuddyEvent, "state" | "seatsLeft" | "waitlistEnabled">) {
  switch (e.state) {
    case "open":
      if (e.seatsLeft === null) return "registration open";
      if (e.seatsLeft === 0) return e.waitlistEnabled === false ? "full" : "full, waitlist open";
      return `registration open · ${e.seatsLeft} seat${e.seatsLeft === 1 ? "" : "s"} left`;
    case "not_open_yet":
      return "registration opens soon";
    case "closed":
      return "registration closed";
    case "cancelled":
      return "cancelled";
    default:
      return "ended";
  }
}

/** One markdown line per event, with a link the chat panel renders. */
export function eventLine(e: BuddyEvent) {
  return `**[${e.title}](/events/${e.slug})** · ${e.when} · ${e.where} · ${stateLabel(e)}`;
}
