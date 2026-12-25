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

/** Just the day for study-jam weeks, e.g. "Mon, 5 Jan". */
const WEEK_DAY = (timeZone: string) => new Intl.DateTimeFormat("en-IN", { weekday: "short", day: "numeric", month: "short", timeZone });

export const metadata: Metadata = { title: "My ticket", robots: { index: false } };

export default function TicketPage(props: PageProps<"/app/tickets/[id]">) {
  return (
    <div className="mx-auto max-w-lg">
      <Link href="/app/tickets" className="inline-flex min-h-8 items-center gap-1 text-sm font-medium underline underline-offset-4">← All tickets</Link>
      <Suspense fallback={<p className="mt-6" aria-busy="true">Loading ticket…</p>}>
        <Ticket params={props.params} />
      </Suspense>
    </div>
  );
}

async function Ticket({ params }: Pick<PageProps<"/app/tickets/[id]">, "params">) {
  const { id } = await params;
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
  // The QR holds only the random ticket code: no name, email or event data (DESIGN.md §8.3).
  const svg = confirmed
    ? await QRCode.toString(t.ticketCode, { type: "svg", margin: 1, errorCorrectionLevel: "M", color: { dark: "#1e1e1e", light: "#ffffff" } })
    : null;

  return (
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
      {confirmed && t.isOnline && t.meetingUrl && (
        <p className="mt-4 text-center">
          <a href={t.meetingUrl} className="font-medium underline underline-offset-4" rel="noopener noreferrer">
            Join the online session
          </a>
        </p>
      )}
      {confirmed && !t.checkedInAt && (
        <p className="mt-6 text-sm text-ink-muted">
          {t.isOnline
            ? "This is an online event, so there's no door to show the QR at. The join link appears here, or in the event's hub, once the organisers add it."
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
  );
}
