import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { looksLikeId } from "@/lib/ids";
import QRCode from "qrcode";
import { Suspense } from "react";
import { formatEventDate } from "@gdg/core/lib/format";
import { MonoLabel } from "@gdg/ui/ui/mono-label";
import { NotchCard } from "@gdg/ui/ui/notch-card";
import { requireUser } from "@gdg/core/lib/auth/session";
import { db } from "@gdg/core/lib/db";
import { getMyTicket } from "@gdg/core/modules/registrations";
import { feedbackStatus, setSessionDoneAction, studyJamChecklist, submitFeedbackAction } from "@gdg/core/modules/engagement";
import { ScrollToHash } from "@/components/pass/scroll-to-hash";
import { StudyJamTracker } from "@/components/pass/study-jam-tracker";
import { FeedbackForm } from "@/components/pass/feedback-form";
import { WelcomeBurst } from "@/components/pass/welcome-burst";
import { resolveFeatures } from "@gdg/core/db/schema";

/** Just the day for study-jam weeks, e.g. "Mon, 5 Jan". */
const WEEK_DAY = (timeZone: string) => new Intl.DateTimeFormat("en-IN", { weekday: "short", day: "numeric", month: "short", timeZone });

export const metadata: Metadata = { title: "My ticket", robots: { index: false } };

export default function TicketPage(props: PageProps<"/app/tickets/[id]">) {
  return (
    <div className="mx-auto max-w-lg">
      <Link href="/app/tickets" className="inline-flex min-h-8 items-center gap-1 text-sm font-medium underline underline-offset-4">← All tickets</Link>
      <Suspense fallback={<p className="mt-6" aria-busy="true">Loading ticket…</p>}>
        <Ticket params={props.params} searchParams={props.searchParams} />
      </Suspense>
    </div>
  );
}

async function Ticket({ params, searchParams }: Pick<PageProps<"/app/tickets/[id]">, "params" | "searchParams">) {
  const { id } = await params;
  const { welcome } = await searchParams;
  const user = await requireUser();
  if (!looksLikeId(id)) notFound();
  const now = new Date();
  // All three are scoped to this user's own registration, so running them together exposes nothing extra.
  const [t, feedback, weeks] = await Promise.all([
    getMyTicket(db, id, user.id),
    feedbackStatus(db, id, user.id, now),
    studyJamChecklist(db, id, user.id, now),
  ]);
  if (!t) notFound();

  const confirmed = t.status === "confirmed";
  const hasHub = resolveFeatures(t.features).hub;
  // Without a hub there's no verify screen, so the event's own link shows only while the call is open (15 min before
  // the start until the end), never days ahead to be forwarded.
  const callOpen = now.getTime() >= t.startsAt.getTime() - 15 * 60_000 && now < t.endsAt;
  // The QR holds only the random ticket code: no name, email or event data (DESIGN.md §8.3).
  const svg = confirmed
    ? await QRCode.toString(t.ticketCode, { type: "svg", margin: 1, errorCorrectionLevel: "M", color: { dark: "#1e1e1e", light: "#ffffff" } })
    : null;

  return (
    <>
    {welcome === "1" && confirmed && (
      // Straight after registering: the pass is ready, and (for an event with a portal) the way in.
      <section aria-labelledby="welcome-h" className="pop-in mt-6 rounded-[var(--radius-tile)] border-2 border-ink bg-g-green-pastel p-5 shadow-hard">
        <WelcomeBurst />
        <h2 id="welcome-h" className="text-xl font-bold">You&apos;re in! This is your GDG Pass.</h2>
        <ol className="mt-3 list-decimal space-y-1 pl-5 text-sm">
          <li>Your pass and its QR are saved in your dashboard. It&apos;s yours only: don&apos;t share it.</li>
          {hasHub ? (
            <li>The {t.title} portal is open to you: sessions, tasks and points. It&apos;s also under <strong>Events</strong> in your dashboard.</li>
          ) : (
            <li>Find it any time under <strong>Tickets</strong> in your dashboard.</li>
          )}
          {t.isOnline && hasHub && <li>Before each online session, you verify this pass on the way into the call.</li>}
        </ol>
        <div className="mt-4 flex flex-wrap gap-3">
          {hasHub && (
            <a href={`/e/${t.slug}`} className="inline-flex min-h-11 items-center gap-2 rounded-full border-2 border-ink bg-ink px-5 font-medium text-white">
              Open the event portal →
            </a>
          )}
          <a
            href={hasHub ? "/app/events" : "/app/tickets"}
            className={hasHub ? "inline-flex min-h-11 items-center gap-2 rounded-full border-2 border-ink bg-white px-5 font-medium" : "inline-flex min-h-11 items-center gap-2 rounded-full border-2 border-ink bg-ink px-5 font-medium text-white"}
          >
            {hasHub ? "Events in my dashboard" : "My tickets →"}
          </a>
        </div>
      </section>
    )}
    <NotchCard className="mt-6" fill="#c3ecf6" contentClassName="p-6 sm:p-8">
      <MonoLabel>GDG on Campus · Graphic Era University</MonoLabel>
      <h1 className="mt-2 text-3xl font-medium">{t.title}</h1>
      <p className="mt-2 font-mono text-sm">{formatEventDate(t.startsAt, t.endsAt, t.timezone)}</p>
      <p className="mt-1">{t.isOnline ? "Online" : t.venue}</p>

      {svg ? (
        <figure className="mt-6">
          <div
            className="mx-auto aspect-square w-full max-w-72 rounded-2xl border-2 border-ink bg-white p-3 [&>svg]:size-full"
            role="img"
            aria-label={`Ticket QR code for ${user.name}`}
            dangerouslySetInnerHTML={{ __html: svg }}
          />
          <figcaption className="mt-3 text-center">
            <span className="block text-lg font-medium">{user.name}</span>
            <span className="block font-mono text-xs break-all text-ink-muted">{t.ticketCode}</span>
          </figcaption>
        </figure>
      ) : (
        <p className="mt-6 rounded-xl border-2 border-ink bg-g-yellow-pastel p-4 font-medium">
          {t.status === "waitlisted"
            ? "You're on the waitlist. If a seat frees up, we'll email you and your QR ticket will appear here."
            : "This registration was cancelled."}
        </p>
      )}

      {t.checkedInAt && <p className="mt-4 text-center font-medium">✓ Checked in</p>}
      {confirmed && hasHub && (
        <p className="mt-4 text-center">
          <a href={`/e/${t.slug}`} className="font-medium underline underline-offset-4">
            Open the event portal
          </a>
        </p>
      )}
      {confirmed && t.communityUrl && (
        <p className="mt-4 text-center">
          <a href={t.communityUrl} target="_blank" rel="noopener noreferrer" className="font-medium underline underline-offset-4">
            Join the event group <span aria-hidden>↗</span>
          </a>
        </p>
      )}
      {confirmed && t.isOnline && !hasHub && t.meetingUrl && callOpen && (
        <p className="mt-4 text-center">
          <a href={t.meetingUrl} className="font-medium underline underline-offset-4" rel="noopener noreferrer">
            Join the online session
          </a>
        </p>
      )}
      {confirmed && !t.checkedInAt && (
        <p className="mt-6 text-sm text-ink-muted">
          {t.isOnline
            ? hasHub
              ? "Online event: join each session from the event portal. Join checks this pass first, and that marks you present."
              : "Online event: the join link appears here from 15 minutes before the start."
            : "Show this QR at the door. Turn your screen brightness up. A screenshot works too if the network is bad."}
        </p>
      )}
      {weeks && (
        <section aria-labelledby="jam-h" className="mt-8 rounded-[var(--radius-tile)] border-2 border-ink bg-white p-5 shadow-tone">
          <h2 id="jam-h" className="text-xl font-medium">Your study jam progress</h2>
          <p className="mt-1 mb-4 text-sm text-ink-muted">Tick off each week as you finish it. Only you see this.</p>
          <StudyJamTracker
            weeks={weeks.map((w) => ({ id: w.id, title: w.title, done: w.done, unlocked: w.unlocked, when: WEEK_DAY(t.timezone).format(w.startsAt) }))}
            toggle={setSessionDoneAction.bind(null, id)}
          />
        </section>
      )}
      {(feedback === "open" || feedback === "answered") && (
        <section id="feedback" aria-labelledby="feedback-h" className="mt-8 scroll-mt-24 rounded-[var(--radius-tile)] border-2 border-ink bg-white p-5 shadow-tone">
          <ScrollToHash id="feedback" />
          <h2 id="feedback-h" className="text-xl font-medium">
            {feedback === "open" ? "Tell the organisers how it went" : "Feedback sent"}
          </h2>
          {feedback === "open" ? (
            <div className="mt-4">
              <FeedbackForm action={submitFeedbackAction.bind(null, id)} />
            </div>
          ) : (
            <p className="mt-2 text-ink-muted">Thanks for helping make the next one better.</p>
          )}
        </section>
      )}
    </NotchCard>
    </>
  );
}
