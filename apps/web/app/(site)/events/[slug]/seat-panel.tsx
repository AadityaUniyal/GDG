import { connection } from "next/server";
import { resolveFeatures, type FormQuestion } from "@gdg/core/db/schema";
import { AppLink, ButtonLink } from "@gdg/ui/ui/button";
import { MonoLabel } from "@gdg/ui/ui/mono-label";
import { getCurrentUser } from "@gdg/core/lib/auth/session";
import { db } from "@gdg/core/lib/db";
import { getEvent, getSeats, registrationState, seatsLeft } from "@gdg/core/modules/events";
import { getMyRegistration, registerAction } from "@gdg/core/modules/registrations";
import { RegisterForm } from "./register-form";

const stateCopy = {
  not_published: "Not published yet",
  cancelled: "This event was cancelled",
  not_open_yet: "Registration opens soon",
  closed: "Registration closed",
  ended: "This event has ended",
} as const;

/**
 * The only per-request part of the event page: seat count (cached ~5 s) and the visitor's own
 * registration (private). The rest of the page stays a cached static shell (DESIGN.md §10).
 */
export async function SeatPanel({
  eventId,
  slug,
  form,
  returnTo = `/events/${slug}`,
}: {
  eventId: string;
  slug: string;
  form: FormQuestion[];
  /** Where "Sign in to register" brings people back to (the event page, or the event's hub lobby). */
  returnTo?: string;
}) {
  await connection();
  const now = new Date();
  const [event, seats, user] = await Promise.all([getEvent(slug), getSeats(eventId), getCurrentUser()]);
  if (!event || !seats) return null;

  const state = registrationState(event, now);
  const left = seatsLeft(seats.capacity, seats.confirmedCount);
  const mine = user ? await getMyRegistration(db, eventId, user.id) : null;

  return (
    <div className="rounded-[var(--radius-card)] border-2 border-ink bg-white p-6 shadow-tone-lg">
      {seats.capacity !== null && (
        <div>
          <MonoLabel>Seats left</MonoLabel>
          <p className="mt-1 text-3xl font-bold" aria-live="polite">
            {left} <span className="text-base font-normal text-ink-muted">/ {seats.capacity}</span>
          </p>
          <div className="mt-3 h-3 overflow-hidden rounded-full border-2 border-ink bg-off-white" aria-hidden="true">
            <div className="h-full bg-g-green" style={{ width: `${Math.min(100, (seats.confirmedCount / seats.capacity) * 100)}%` }} />
          </div>
          {seats.waitlisted > 0 && <p className="mt-2 text-sm text-ink-muted">{seats.waitlisted} on the waitlist</p>}
        </div>
      )}

      <div className={seats.capacity !== null ? "mt-6" : undefined}>
        {mine && mine.status !== "cancelled" ? (
          <div>
            <p className="font-medium">
              {mine.status === "confirmed" ? "✓ You're registered." : "You're on the waitlist."}
            </p>
            {mine.status === "confirmed" && event && resolveFeatures(event.features).hub && (
              <AppLink href={`/e/${slug}`} variant="pop" className="mt-3 w-full bg-g-green">
                Open the event hub
              </AppLink>
            )}
            <AppLink href="/app" variant="secondary" className="mt-3 w-full">
              View my ticket
            </AppLink>
          </div>
        ) : state !== "open" ? (
          <p className="font-medium">{stateCopy[state]}</p>
        ) : !user ? (
          <ButtonLink href={`/login?next=${encodeURIComponent(returnTo)}`} className="w-full">
            Sign in to register
          </ButtonLink>
        ) : (
          <>
            {(left !== 0 || seats.waitlistEnabled) && (
              <h2 className="mb-4 text-xl font-medium">{left === 0 ? "Join the waitlist" : "Register"}</h2>
            )}
            <RegisterForm registerAction={registerAction.bind(null, eventId)} form={form} full={left === 0} waitlist={seats.waitlistEnabled} />
          </>
        )}
      </div>
    </div>
  );
}
