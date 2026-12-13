import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import QRCode from "qrcode";
import { Suspense } from "react";
import { formatEventDate } from "@gdg/core/lib/format";
import { MonoLabel } from "@gdg/ui/ui/mono-label";
import { NotchCard } from "@gdg/ui/ui/notch-card";
import { requireUser } from "@gdg/core/lib/auth/session";
import { db } from "@gdg/core/lib/db";
import { getMyTicket } from "@gdg/core/modules/registrations";

export const metadata: Metadata = { title: "My ticket", robots: { index: false } };

export default function TicketPage(props: PageProps<"/app/tickets/[id]">) {
  return (
    <div className="mx-auto max-w-lg">
      <Link href="/app/tickets" className="inline-flex items-center gap-1 text-sm font-medium underline underline-offset-4">← All tickets</Link>
      <Suspense fallback={<p className="mt-6" aria-busy="true">Loading ticket…</p>}>
        <Ticket params={props.params} />
      </Suspense>
    </div>
  );
}

async function Ticket({ params }: Pick<PageProps<"/app/tickets/[id]">, "params">) {
  const { id } = await params;
  const user = await requireUser();
  const t = await getMyTicket(db, id, user.id);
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
          Show this QR at the door. Turn your screen brightness up. A screenshot works too if the network is bad.
        </p>
      )}
    </NotchCard>
  );
}
