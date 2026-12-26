import { connection } from "next/server";
import { resolveFeatures, type FormQuestion } from "@gdg/core/db/schema";
import { AppLink, ButtonLink } from "@gdg/ui/ui/button";
import { MonoLabel } from "@gdg/ui/ui/mono-label";
import { getCurrentUser } from "@gdg/core/lib/auth/session";
import { db } from "@gdg/core/lib/db";
import { getEvent, getSeats, registrationState, seatsLeft } from "@gdg/core/modules/events";
import { getMyRegistration, registerAction } from "@gdg/core/modules/registrations";
import { RegisterForm } from "./register-form";

/** A numbered step marker, in the site's ink-outline style. */
function StepDot({ n }: { n: number }) {
  return (
    <span aria-hidden className="grid size-8 shrink-0 place-items-center rounded-full border-2 border-ink bg-white font-mono text-sm font-bold shadow-[2px_2px_0_0_var(--color-ink)]">
      {n}
    </span>
  );
}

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
  // Hub events (ZERO2PR and the like) are open to everyone who registers, so there's no seat counter to show.
  const hasHub = resolveFeatures(event.features).hub;
  const showSeats = seats.capacity !== null && !hasHub;
  // Two-step registration: the organisers' interest form first (it leads into the event's group), then the portal.
  const formUrl = event.interestFormUrl;
  // Step 1 is shown before portal registration opens too, so people can join the group early.
  const steps = Boolean(formUrl) && !(mine && mine.status !== "cancelled") && (state === "open" || state === "not_open_yet");
  const opensOn =
    state === "not_open_yet" && event.registrationOpensAt
      ? new Intl.DateTimeFormat("en-IN", { day: "numeric", month: "short", hour: "numeric", minute: "2-digit", timeZone: event.timezone }).format(event.registrationOpensAt)
      : null;

  return (
    <div className="rounded-[var(--radius-card)] border-2 border-ink bg-white p-6 shadow-tone-lg">
      {showSeats && seats.capacity !== null && (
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

      <div className={showSeats ? "mt-6" : undefined}>
        {mine && mine.status !== "cancelled" ? (
          <div>
            <p className="font-medium">
              {mine.status === "confirmed" ? "✓ You're registered. Your GDG Pass is ready." : "You're on the waitlist."}
            </p>
            {mine.status === "confirmed" && hasHub && (
              <p className="mt-1 text-sm text-ink-muted">The event portal is open to you: sessions, tasks and points.</p>
            )}
            {mine.status === "confirmed" && hasHub && (
              <a
                href={`/e/${slug}`}
                className="mt-3 flex min-h-11 w-full items-center justify-center gap-2 rounded-full border-2 border-ink bg-ink px-4 font-medium text-white"
              >
                Open the event portal <span aria-hidden>→</span>
              </a>
            )}
            <AppLink href={`/app/tickets/${mine.id}`} variant={hasHub && mine.status === "confirmed" ? "secondary" : "pop"} className={hasHub && mine.status === "confirmed" ? "mt-3 w-full" : "mt-3 w-full bg-g-green"}>
              {mine.status === "confirmed" ? "Open my GDG Pass" : "See my place"}
            </AppLink>
            <AppLink href="/app/events" variant="secondary" className="mt-3 w-full">
              Go to my dashboard
            </AppLink>
            {mine.communityUrl && (
              <a
                href={mine.communityUrl}
                target="_blank"
                rel="noopener noreferrer"
                className="mt-3 flex min-h-11 w-full items-center justify-center gap-2 rounded-full border-2 border-ink bg-g-green-pastel px-4 font-medium"
              >
                Join the event group <span aria-hidden>↗</span>
              </a>
            )}
          </div>
        ) : steps && formUrl ? (
          <ol className="space-y-5" aria-label="How to register">
            <li className="flex gap-3">
              <StepDot n={1} />
              <div className="min-w-0 flex-1">
                <h2 className="text-lg font-medium">Fill the interest form</h2>
                <p className="mt-1 text-sm text-ink-muted">It takes a minute and adds you to the event&apos;s WhatsApp group, where registration news comes first.</p>
                <a
                  href={formUrl}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="mt-3 flex min-h-11 w-full items-center justify-center gap-2 rounded-full border-2 border-ink bg-g-yellow-pastel px-4 font-medium shadow-[3px_3px_0_0_var(--color-ink)] transition-[translate,box-shadow] duration-150 hover:-translate-y-0.5 active:translate-x-0.5 active:translate-y-0.5 active:shadow-none"
                >
                  Open the interest form <span aria-hidden>↗</span>
                </a>
              </div>
            </li>
            <li className="flex gap-3">
              <StepDot n={2} />
              <div className="min-w-0 flex-1">
                <h2 className="text-lg font-medium">Register here for your GDG Pass</h2>
                <p className="mt-1 mb-3 text-sm text-ink-muted">Your pass opens the event portal: sessions, tasks and your QR for joining calls.</p>
                {state !== "open" ? (
                  <p className="rounded-2xl border-2 border-dashed border-ink/40 px-4 py-3 text-sm font-medium">
                    {opensOn ? `Portal registration opens ${opensOn}.` : "Portal registration opens soon."} Fill the form now so you don&apos;t miss it.
                  </p>
                ) : !user ? (
                  <ButtonLink href={`/login?next=${encodeURIComponent(returnTo)}`} className="w-full">
                    Sign in to register
                  </ButtonLink>
                ) : (
                  <RegisterForm registerAction={registerAction.bind(null, eventId)} form={form} full={left === 0} waitlist={seats.waitlistEnabled} confirmForm />
                )}
              </div>
            </li>
          </ol>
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
