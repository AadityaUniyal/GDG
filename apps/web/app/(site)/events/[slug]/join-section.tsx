import "./join.css";
import { cache, type CSSProperties, type ReactNode } from "react";
import { connection } from "next/server";
import { resolveFeatures, type FormQuestion } from "@gdg/core/db/schema";
import { AppLink, ButtonLink } from "@gdg/ui/ui/button";
import { MonoLabel } from "@gdg/ui/ui/mono-label";
import { cn } from "@gdg/ui/ui/cn";
import { getCurrentUser } from "@gdg/core/lib/auth/session";
import { db } from "@gdg/core/lib/db";
import { getEvent, getSeats, registrationState, seatsLeft } from "@gdg/core/modules/events";
import { getMyRegistration, registerAction } from "@gdg/core/modules/registrations";
import { Icon, type IconName } from "@/components/icons";
import { RegisterForm } from "./register-form";

/**
 * The event page's "How to join" (owner's flow, 2026-12-26). The event page only tells people about the event; it
 * never opens the event portal. Joining is two steps:
 *  1. the organisers' Google Form (it adds people to the event's WhatsApp group), when the event has one;
 *  2. registration in the portal, right here. That gives the GDG Pass, the dashboard's Events page shows the event as
 *     registered, and the event portal opens from the dashboard.
 * The two are separate: filling the form doesn't register anyone in the portal.
 */

const stateCopy = {
  not_published: "Not published yet",
  cancelled: "This event was cancelled",
  not_open_yet: "Registration opens soon",
  closed: "Registration closed",
  ended: "This event has ended",
} as const;

/** Everything per-request the join section and its sidebar summary need. Cached so the page reads it once. */
const loadJoin = cache(async (slug: string) => {
  await connection();
  const now = new Date();
  const event = await getEvent(slug);
  if (!event) return null;
  const [seats, user] = await Promise.all([getSeats(event.id), getCurrentUser()]);
  if (!seats) return null;
  const mine = user ? await getMyRegistration(db, event.id, user.id) : null;
  const state = registrationState(event, now);
  const hasHub = resolveFeatures(event.features).hub;
  return {
    event,
    seats,
    user,
    state,
    hasHub,
    mine: mine && mine.status !== "cancelled" ? mine : null,
    left: seatsLeft(seats.capacity, seats.confirmedCount),
    // Hub events (ZERO2PR and the like) take everyone who registers, so there's no seat counter.
    showSeats: seats.capacity !== null && !hasHub,
    opensOn:
      state === "not_open_yet" && event.registrationOpensAt
        ? new Intl.DateTimeFormat("en-IN", { day: "numeric", month: "short", hour: "numeric", minute: "2-digit", timeZone: event.timezone }).format(event.registrationOpensAt)
        : null,
  };
});

/** Joining is on offer: registration open or opening soon, or the visitor already has a place. */
const joinable = (j: NonNullable<Awaited<ReturnType<typeof loadJoin>>>) => Boolean(j.mine) || j.state === "open" || j.state === "not_open_yet";

export async function JoinSection({ slug, form }: { slug: string; form: FormQuestion[] }) {
  const j = await loadJoin(slug);
  if (!j || !joinable(j)) return null;
  const formUrl = j.event.interestFormUrl;
  const returnTo = `/events/${slug}#join`;

  return (
    <section id="join" aria-labelledby="join-title" className="mt-10 scroll-mt-24">
      <MonoLabel>How to join</MonoLabel>
      <h2 id="join-title" className="mt-1 text-3xl font-medium tracking-tight">
        {j.mine ? "You're in. Here's what's next" : formUrl ? "Two steps and you're in" : "One step and you're in"}
      </h2>

      <ol className="mt-6" aria-label="Steps to join">
        {formUrl && (
          <>
            <li className="join-step rise-in">
              <StepCard n={1} tab="Step 1 · Community" tabClass="bg-g-yellow-pastel">
                <div className="flex flex-col gap-5 sm:flex-row sm:items-center">
                  <FormArt />
                  <div className="min-w-0 flex-1">
                    <h3 className="text-xl font-medium">Fill the Google Form</h3>
                    <p className="mt-1 text-ink-muted">
                      It takes a minute and adds you to the event&apos;s WhatsApp group, where every update lands first.
                    </p>
                    <a
                      href={formUrl}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="mt-4 inline-flex min-h-11 items-center gap-2 rounded-full border-2 border-ink bg-g-yellow px-5 font-bold shadow-[4px_4px_0_0_var(--color-ink)] transition-[translate,box-shadow] duration-150 hover:-translate-y-0.5 hover:shadow-[6px_6px_0_0_var(--color-ink)] active:translate-x-1 active:translate-y-1 active:shadow-none"
                    >
                      Open the Google Form <span aria-hidden>↗</span>
                      <span className="sr-only">(opens in a new tab)</span>
                    </a>
                  </div>
                </div>
                {!j.mine && (
                  <p className="mt-4 rounded-xl bg-off-white px-3 py-2 text-sm">
                    <strong className="font-medium">Heads up:</strong> the form isn&apos;t your registration. Do step 2 as well to get your GDG Pass.
                  </p>
                )}
              </StepCard>
            </li>
            <li aria-hidden className="join-wire-row">
              <span className="join-wire" />
              <span className="join-then">then</span>
            </li>
          </>
        )}

        <li className="join-step rise-in" style={{ "--d": formUrl ? "120ms" : "0ms" } as CSSProperties}>
          <StepCard n={formUrl ? 2 : 1} tab={formUrl ? "Step 2 · Portal" : "Register · Portal"} tabClass="bg-(--tone-pastel)">
            <h3 className="text-xl font-medium">Register in the portal</h3>
            <p className="mt-1 text-ink-muted">One registration does it all. Here&apos;s how it plays out:</p>
            <Journey done={j.mine?.status === "confirmed" ? 3 : j.mine ? 1 : 0} hasHub={j.hasHub} />

            <div className="mt-6 border-t-2 border-dashed border-ink/20 pt-5">
              {j.mine ? (
                <Registered status={j.mine.status} ticketId={j.mine.id} hasHub={j.hasHub} communityUrl={j.mine.communityUrl} />
              ) : j.state === "not_open_yet" ? (
                <p className="rounded-2xl border-2 border-dashed border-ink/40 px-4 py-3 font-medium">
                  {j.opensOn ? `Portal registration opens ${j.opensOn}.` : "Portal registration opens soon."}
                  {formUrl ? " Fill the Google Form now so you don't miss it." : " Check back then."}
                </p>
              ) : !j.user ? (
                <div>
                  <p className="mb-3 text-sm text-ink-muted">Sign in with your Google account first. It only takes a tap, and you stay signed in.</p>
                  <ButtonLink href={`/login?next=${encodeURIComponent(returnTo)}`} className="w-full sm:w-auto">
                    Sign in to register
                  </ButtonLink>
                </div>
              ) : (
                <RegisterForm
                  registerAction={registerAction.bind(null, j.event.id)}
                  form={form}
                  full={j.left === 0}
                  waitlist={j.seats.waitlistEnabled}
                  confirmForm={Boolean(formUrl)}
                  after={<DashboardCta hasHub={j.hasHub} />}
                />
              )}
            </div>
          </StepCard>
        </li>
      </ol>
    </section>
  );
}

/** The sidebar's short version: seats, where you stand, and a jump to the join section. */
export async function JoinStatus({ slug }: { slug: string }) {
  const j = await loadJoin(slug);
  if (!j) return null;
  return (
    <div className="rounded-[var(--radius-card)] border-2 border-ink bg-white p-6 shadow-tone-lg">
      {j.showSeats && j.seats.capacity !== null && (
        <div className="mb-5">
          <MonoLabel>Seats left</MonoLabel>
          <p className="mt-1 text-3xl font-bold" aria-live="polite">
            {j.left} <span className="text-base font-normal text-ink-muted">/ {j.seats.capacity}</span>
          </p>
          <div className="mt-3 h-3 overflow-hidden rounded-full border-2 border-ink bg-off-white" aria-hidden="true">
            <div className="h-full bg-g-green" style={{ width: `${Math.min(100, (j.seats.confirmedCount / j.seats.capacity) * 100)}%` }} />
          </div>
          {j.seats.waitlisted > 0 && <p className="mt-2 text-sm text-ink-muted">{j.seats.waitlisted} on the waitlist</p>}
        </div>
      )}
      {j.mine ? (
        <>
          <p className="font-medium">{j.mine.status === "confirmed" ? "✓ You're registered" : "You're on the waitlist"}</p>
          <AppLink href="/app/events" variant="pop" className="mt-3 w-full">
            Go to my dashboard
          </AppLink>
          <AppLink href={`/app/tickets/${j.mine.id}`} variant="secondary" className="mt-3 w-full">
            {j.mine.status === "confirmed" ? "Open my GDG Pass" : "See my place"}
          </AppLink>
        </>
      ) : joinable(j) ? (
        <>
          <p className="font-medium">{j.state === "open" ? "Registration is open" : stateCopy.not_open_yet}</p>
          <p className="mt-1 text-sm text-ink-muted">{j.event.interestFormUrl ? "Two quick steps: the Google Form, then the portal." : "Register in the portal to get your GDG Pass."}</p>
          <a
            href="#join"
            className="mt-4 flex min-h-11 w-full items-center justify-center gap-2 rounded-full border-2 border-ink bg-ink px-4 font-medium text-white transition-transform hover:-translate-y-0.5"
          >
            How to join <span aria-hidden>↓</span>
          </a>
        </>
      ) : (
        <p className="font-medium">{stateCopy[j.state as keyof typeof stateCopy] ?? stateCopy.closed}</p>
      )}
    </div>
  );
}

function StepCard({ n, tab, tabClass, children }: { n: number; tab: string; tabClass: string; children: ReactNode }) {
  return (
    <div className="relative pt-8">
      <span className={cn("absolute top-0 left-5 inline-flex items-center gap-2 rounded-t-xl border-2 border-b-0 border-ink px-3 pt-1 pb-2.5 font-mono text-xs tracking-wide uppercase", tabClass)}>
        <span aria-hidden className="grid size-5 place-items-center rounded-full border-2 border-ink bg-white text-[0.65rem] font-bold">
          {n}
        </span>
        {tab}
      </span>
      <div className="rounded-[var(--radius-card)] border-2 border-ink bg-white p-5 shadow-tone-lg sm:p-7">{children}</div>
    </div>
  );
}

/** A tiny form filling itself in, then a tick. Decoration only. */
function FormArt() {
  return (
    <div aria-hidden className="join-form relative w-32 shrink-0 rounded-2xl border-2 border-ink bg-g-yellow-pastel p-3 shadow-[3px_3px_0_0_var(--color-ink)]">
      <span className="block h-2 w-10 rounded-full bg-ink/80" />
      {[0, 1, 2].map((i) => (
        <span key={i} className="mt-2.5 block rounded-md border-2 border-ink bg-white p-1">
          <span className="join-form-line block h-1.5 rounded-full bg-ink" style={{ "--d": `${i * 450}ms`, width: `${[85, 60, 75][i]}%` } as CSSProperties} />
        </span>
      ))}
      <span className="join-tick absolute -right-3 -bottom-3 grid size-9 place-items-center rounded-full border-2 border-ink bg-g-green text-white">
        <Icon name="check" size={18} strokeWidth={3} />
      </span>
    </div>
  );
}

const JOURNEY: { icon: IconName; title: string; note: string }[] = [
  { icon: "check", title: "Register", note: "right here" },
  { icon: "ticket", title: "GDG Pass", note: "made for you" },
  { icon: "home", title: "Dashboard", note: "shows “Registered”" },
  { icon: "rocket", title: "Event portal", note: "opens from there" },
];

/** Register → GDG Pass → dashboard → event portal. A dot runs along it; finished steps stay filled. */
function Journey({ done, hasHub }: { done: number; hasHub: boolean }) {
  const steps = hasHub ? JOURNEY : JOURNEY.slice(0, 3);
  return (
    <div className={cn("join-journey relative mt-6", done > 0 && "is-done")} style={{ "--n": steps.length } as CSSProperties}>
      <div aria-hidden className="join-track absolute top-6 right-[calc(50%/var(--n))] left-[calc(50%/var(--n))] h-1 rounded-full bg-ink/15">
        <span className="join-track-fill block h-full rounded-full bg-ink" style={done > 0 ? { scale: `${Math.min(1, done / (steps.length - 1))} 1` } : undefined} />
      </div>
      <ol className="relative grid" style={{ gridTemplateColumns: `repeat(${steps.length}, minmax(0, 1fr))` }} aria-label="What happens when you register">
        {steps.map((s, i) => (
          <li key={s.title} className="flex flex-col items-center text-center">
            <span
              className={cn("join-node grid size-12 place-items-center rounded-full border-2 border-ink", i < done ? "bg-(--tone-pastel)" : "bg-white")}
              style={{ "--i": i } as CSSProperties}
            >
              <Icon name={i < done ? "check" : s.icon} size={20} />
            </span>
            <span className="mt-2 text-sm leading-tight font-medium">{s.title}</span>
            <span className="text-xs leading-tight text-ink-muted">{s.note}</span>
          </li>
        ))}
      </ol>
    </div>
  );
}

function DashboardCta({ hasHub }: { hasHub: boolean }) {
  return (
    <div className="mt-4 rounded-2xl border-2 border-ink bg-(--tone-pastel) p-4">
      <p className="text-sm">
        Your GDG Pass is ready and your dashboard now shows this event as registered.
        {hasHub ? " Open the event portal from there." : ""}
      </p>
      <AppLink href="/app/events" variant="pop" className="mt-3 w-full sm:w-auto">
        Go to my dashboard <span aria-hidden>→</span>
      </AppLink>
    </div>
  );
}

function Registered({ status, ticketId, hasHub, communityUrl }: { status: string; ticketId: string; hasHub: boolean; communityUrl: string | null }) {
  const confirmed = status === "confirmed";
  return (
    <div>
      <p className="text-lg font-medium">{confirmed ? "✓ You're registered. Your GDG Pass is ready." : "You're on the waitlist. We'll email you if a seat frees up."}</p>
      {confirmed && hasHub && <p className="mt-1 text-sm text-ink-muted">Your dashboard shows the event as registered; open the event portal from there.</p>}
      <div className="mt-4 flex flex-wrap gap-3">
        <AppLink href="/app/events" variant="pop">
          Go to my dashboard <span aria-hidden>→</span>
        </AppLink>
        <AppLink href={`/app/tickets/${ticketId}`} variant="secondary">
          {confirmed ? "Open my GDG Pass" : "See my place"}
        </AppLink>
        {communityUrl && (
          <a
            href={communityUrl}
            target="_blank"
            rel="noopener noreferrer"
            className="inline-flex min-h-11 items-center gap-2 rounded-full border-2 border-ink bg-g-green-pastel px-5 font-medium"
          >
            Join the event group <span aria-hidden>↗</span>
          </a>
        )}
      </div>
    </div>
  );
}
