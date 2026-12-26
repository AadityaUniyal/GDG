import type { Metadata } from "next";
import Link from "next/link";
import QRCode from "qrcode";
import { Suspense } from "react";
import { db } from "@gdg/core/lib/db";
import { formatEventDate } from "@gdg/core/lib/format";
import { featuredSession, getPassCheck, listHubSessions, verifyAndJoinAction } from "@gdg/core/modules/hub";
import { cn } from "@gdg/ui/ui/cn";
import { Forky } from "@/components/hub/forky";
import { HubIcon } from "@/components/hub/icons";
import { requireHubPart } from "@/lib/hub";
import { VerifyButton } from "./verify-button";

export const metadata: Metadata = { title: "Verify your GDG Pass", robots: { index: false } };

const TIME = (tz: string) => new Intl.DateTimeFormat("en-IN", { hour: "numeric", minute: "2-digit", hour12: true, timeZone: tz });

export default function VerifyPage(props: PageProps<"/e/[slug]/verify">) {
  return (
    <Suspense fallback={<div aria-busy="true" className="skeleton mx-auto h-[32rem] max-w-xl rounded-[var(--radius-card)]" />}>
      <Verify {...props} />
    </Suspense>
  );
}

const BLOCKED = {
  no_pass: { title: "No confirmed pass for this event", body: "The call is only for people whose GDG Pass for this event is confirmed." },
  not_open: { title: "The call isn't open yet", body: "It opens 15 minutes before the session starts. This page will let you in then." },
  ended: { title: "This session has ended", body: "If the organisers share a recording, it shows on the session card." },
  no_link: { title: "No meeting link yet", body: "The organisers haven't added the link. Check back closer to the start." },
} as const;

/**
 * "Verify your GDG Pass" (participants, on the way into a call). Shows the person's own pass for this event (photo,
 * name, QR and the short code hosts read out) and three checks; "Verify and join" re-checks on the server, records the
 * verified join (it counts as attendance) and opens the call. Hosts admit the names on their verified list.
 */
async function Verify({ params, searchParams }: PageProps<"/e/[slug]/verify">) {
  const { slug } = await params;
  const { s } = await searchParams;
  const hub = await requireHubPart(slug, "sessions");
  const { event, user, theme } = hub;
  const now = new Date();
  const sessions = await listHubSessions(db, event.id);
  const session = (typeof s === "string" && sessions.find((x) => x.id === s)) || featuredSession(sessions, now);
  if (!session) {
    return <p className="mx-auto max-w-xl text-center">There are no sessions yet.</p>;
  }
  const check = await getPassCheck(db, user.id, session.id, now);
  if (!check) return <p className="mx-auto max-w-xl text-center">That session doesn&apos;t exist.</p>;
  const git = theme.skin === "git";
  const qr = check.pass
    ? await QRCode.toString(check.pass.ticketCode, { type: "svg", margin: 0, errorCorrectionLevel: "M", color: { dark: "#1e1e1e", light: "#ffffff" } })
    : null;
  const time = TIME(event.timezone);
  const blocked = check.blocked ? BLOCKED[check.blocked] : null;
  const steps = [
    { ok: true, label: `Signed in as ${check.name}` },
    { ok: Boolean(check.pass), label: check.pass ? `Pass confirmed for ${event.title}` : `No confirmed pass for ${event.title}` },
    { ok: !check.blocked, label: check.blocked === "not_open" ? "Call opens 15 minutes before the start" : check.blocked === "ended" ? "Session has ended" : check.blocked === "no_link" ? "Waiting for the meeting link" : "The call is open" },
  ];

  return (
    <div className="mx-auto max-w-xl">
      <section aria-labelledby="verify-title" className="relative pt-8">
        <span className="absolute top-0 left-5 rounded-t-xl border-2 border-b-0 border-ink bg-g-yellow px-3 pt-1 pb-2.5 font-mono text-xs font-bold tracking-wide uppercase">
          {git ? "git verify --pass" : "Verify your pass"}
        </span>
        <div className="rounded-[var(--radius-tile)] border-2 border-ink bg-white p-6 shadow-hard sm:p-8">
          <div className="flex items-start gap-4">
            {git && <Forky mood={check.blocked && check.blocked !== "not_open" ? "stuck" : "listening"} size={64} hello={false} className="shrink-0" />}
            <div className="min-w-0">
              <h1 id="verify-title" className="text-2xl font-bold tracking-tight sm:text-3xl">
                Verify your GDG Pass
              </h1>
              <p className="mt-1 text-ink-muted">
                {session.title} · {formatEventDate(session.startsAt, session.endsAt, event.timezone)}
              </p>
            </div>
          </div>

          {/* The pass itself: the same person, the same code the hosts see on their list. */}
          <div className={cn("mt-6 flex flex-wrap items-center gap-4 rounded-2xl border-2 border-ink p-4 sm:flex-nowrap sm:gap-5", check.pass ? "bg-g-green-pastel" : "bg-off-white")}>
            {check.image ? (
              // eslint-disable-next-line @next/next/no-img-element -- Google profile photos come from many hosts; a plain img keeps them out of the image optimizer.
              <img src={check.image} alt="" width={64} height={64} referrerPolicy="no-referrer" className="size-16 shrink-0 rounded-full border-2 border-ink object-cover" />
            ) : (
              <span aria-hidden className="grid size-16 shrink-0 place-items-center rounded-full border-2 border-ink bg-white text-2xl font-bold">
                {check.name.slice(0, 1).toUpperCase()}
              </span>
            )}
            <div className="min-w-0 flex-1">
              <p className="font-mono text-[11px] font-bold tracking-widest text-ink-muted uppercase">GDG Pass · {event.title}</p>
              <p className="truncate text-xl font-bold">{check.name}</p>
              {check.pass ? (
                <p className="mt-1 font-mono text-sm whitespace-nowrap">
                  Pass code <span className="rounded-md border-2 border-ink bg-white px-1.5 py-0.5 font-bold tracking-wider">{check.pass.tail}</span>
                </p>
              ) : (
                <p className="mt-1 text-sm">No confirmed pass</p>
              )}
            </div>
            {/* On phones the QR drops under the name, centred and bigger, so the name and code get the full width. */}
            {qr && (
              <div className="flex basis-full justify-center sm:basis-auto">
                <div
                  aria-label={`QR code of the GDG Pass for ${check.name}`}
                  role="img"
                  className="size-32 shrink-0 rounded-lg border-2 border-ink bg-white p-1.5 sm:size-20 [&>svg]:size-full"
                  dangerouslySetInnerHTML={{ __html: qr }}
                />
              </div>
            )}
          </div>

          <ol aria-label="Checks" className="mt-5 space-y-2">
            {steps.map((st) => (
              <li key={st.label} className="flex items-center gap-2.5">
                <span aria-hidden className={cn("grid size-6 shrink-0 place-items-center rounded-full border-2 border-ink", st.ok ? "bg-g-green" : "bg-white")}>
                  {st.ok ? <HubIcon name="check" size={14} strokeWidth={3} /> : <span className="size-1.5 rounded-full bg-ink" />}
                </span>
                <span className={cn("font-medium", !st.ok && "text-ink-muted")}>{st.label}</span>
              </li>
            ))}
          </ol>

          <div className="mt-6">
            {blocked ? (
              <div className="rounded-2xl border-2 border-dashed border-ink p-4">
                <p className="font-bold">{blocked.title}</p>
                <p className="mt-1 text-sm">{blocked.body}</p>
                <Link href={`/e/${slug}/sessions`} className="mt-3 inline-flex items-center gap-1 text-sm font-medium underline underline-offset-4">
                  Back to the sessions <HubIcon name="arrow" size={14} />
                </Link>
              </div>
            ) : (
              <>
                {check.verifiedAt && (
                  <p className="mb-3 inline-flex items-center gap-1.5 rounded-full border-2 border-g-green-text bg-g-green-pastel px-3 py-1 text-sm font-bold text-g-green-text">
                    <HubIcon name="check" size={14} strokeWidth={3} /> Verified at {time.format(check.verifiedAt)}
                  </p>
                )}
                <VerifyButton verify={verifyAndJoinAction.bind(null, slug, session.id)} again={Boolean(check.verifiedAt)} />
              </>
            )}
          </div>

          <p className="mt-4 text-xs leading-relaxed text-ink-muted">
            The hosts let people in by the name on their verified list, so join the call with the same name ({check.name}). Verifying marks you present
            for this session. Don&apos;t share the meeting link: others won&apos;t be let in.
          </p>
        </div>
      </section>
    </div>
  );
}
