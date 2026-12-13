import type { EventStatus } from "@gdg/core/db/schema";

export type RegistrationState =
  | "not_published"
  | "cancelled"
  | "not_open_yet"
  | "open"
  | "closed"
  | "ended";

type EventTiming = {
  status: EventStatus;
  endsAt: Date;
  registrationOpensAt: Date | null;
  registrationClosesAt: Date | null;
};

/**
 * Single source of truth for "can people register right now?". Pure, so the UI, the
 * server action and the tests all agree.
 *
 * - `registration_open` with no opening time is open immediately.
 * - `published` opens automatically at `registrationOpensAt` (so a 6 PM opening needs no human).
 * - Registration closes at `registrationClosesAt`, or when the event ends.
 */
export function registrationState(event: EventTiming, now: Date): RegistrationState {
  if (event.status === "draft") return "not_published";
  if (event.status === "cancelled") return "cancelled";
  if (event.status === "completed" || now >= event.endsAt) return "ended";
  if (event.status === "registration_closed") return "closed";
  if (event.registrationClosesAt && now >= event.registrationClosesAt) return "closed";

  if (event.registrationOpensAt) {
    return now >= event.registrationOpensAt ? "open" : "not_open_yet";
  }
  return event.status === "registration_open" ? "open" : "not_open_yet";
}

/** Seats left, or null when the event has no capacity limit. Never negative. */
export function seatsLeft(capacity: number | null, confirmedCount: number): number | null {
  if (capacity === null) return null;
  return Math.max(0, capacity - confirmedCount);
}

/** Public events are everything except drafts. */
export function isPubliclyVisible(status: EventStatus): boolean {
  return status !== "draft";
}
