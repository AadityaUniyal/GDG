import type { Metadata } from "next";
import { resolveFeatures } from "@gdg/core/db/schema";
import Link from "next/link";
import { Suspense } from "react";
import { requireUser } from "@gdg/core/lib/auth/session";
import { formatEventDate } from "@gdg/core/lib/format";
import { db } from "@gdg/core/lib/db";
import { listForViewer } from "@gdg/core/modules/announcements";
import { computeBadges, showUpRate } from "@gdg/core/modules/progress";
import { listMyRegistrations } from "@gdg/core/modules/registrations";
import { pendingFeedback } from "@gdg/core/modules/engagement";
import { Countdown } from "@gdg/ui/events/countdown";
import { RichText } from "@gdg/ui/buddy/rich-text";
import { cn } from "@gdg/ui/ui/cn";
import { AppLink, ButtonLink } from "@gdg/ui/ui/button";
import { CountUp } from "@gdg/ui/ui/count-up";
import { EmptyState } from "@gdg/ui/ui/empty-state";
import { TabCard } from "@gdg/ui/ui/tab-card";
import { Icon } from "@/components/icons";
import { BadgeMedal } from "@/components/pass/badge-medal";
import { Skeleton } from "@/components/pass/page-header";
import { StreakStrip } from "@/components/pass/streak-strip";
import { firstName, getMember, getProgress, greeting } from "@/lib/member";

// The layout's title template only applies to child segments, so this page (same segment) sets the full title.
export const metadata: Metadata = { title: { absolute: "Home · GDG Pass" } };

export default function MemberHome() {
  return (
    <Suspense fallback={<HomeSkeleton />}>
      <Home />
    </Suspense>
  );
}

function HomeSkeleton() {
  return (
    <div className="space-y-6" aria-busy="true">
      <Skeleton className="h-64" />
      <div className="grid grid-cols-2 gap-4 lg:grid-cols-4">
        {[0, 1, 2, 3].map((i) => <Skeleton key={i} className="h-28" />)}
      </div>
    </div>
  );
}

// Announcement tones follow the Launchpad colour roles: info = Learn, celebrate = Celebrate, urgent = Live.
const TONE: Record<string, string> = { info: "bg-g-blue-pastel", celebrate: "bg-g-yellow-pastel", urgent: "bg-g-red-pastel" };
const SINCE = new Intl.DateTimeFormat("en-IN", { month: "short", year: "numeric", timeZone: "Asia/Kolkata" });
const SHORT = new Intl.DateTimeFormat("en-IN", { day: "numeric", month: "short", timeZone: "Asia/Kolkata" });

async function Home() {
  // One session lookup (cached), then everything else at once: each query starts as soon as what it needs is ready,
  // instead of four rounds in a row.
  const user = await requireUser();
  const memberP = getMember();
  const progressP = getProgress(user.id);
  const [{ profile }, { now, history, level, streak }, regs, news, toRate] = await Promise.all([
    memberP,
    progressP,
    listMyRegistrations(db, user.id),
    Promise.all([memberP, progressP]).then(([m, p]) => listForViewer(db, { isStaff: m.isStaff, now: p.now, limit: 5 })),
    progressP.then((p) => pendingFeedback(db, user.id, p.now)),
  ]);

  const upcoming = regs
    .filter((r) => r.status !== "cancelled" && r.event.endsAt >= now)
    .sort((a, b) => a.event.startsAt.getTime() - b.event.startsAt.getTime());
  const next = upcoming[0];
  const badges = computeBadges(history, now);
  const earned = badges.filter((b) => b.earned).length;
  const almost = badges.filter((b) => !b.earned).sort((a, b) => b.progress - a.progress).slice(0, 3);
  const rate = showUpRate(history, now);

  return (
    <div className="space-y-6">
      {/* The pass: a boarding-pass card that is the member's identity in the chapter. */}
      <section aria-label="Your GDG Pass" className="pass-card rise-in grid overflow-hidden rounded-[var(--radius-card)] border-2 border-ink bg-white shadow-hard-lg md:grid-cols-[1fr_auto_minmax(16rem,22rem)]">
        <div className="relative p-6 sm:p-8">
          <div className="pass-stripes" aria-hidden="true" />
          <p className="font-mono text-xs text-ink-muted uppercase">GDG Pass · Member since {SINCE.format(user.createdAt)}</p>
          <h1 className="mt-3 text-4xl font-medium sm:text-5xl">
            {greeting(now)}, {firstName(user.name)}
          </h1>
          <p className="mt-1 text-ink-muted">
            {profile?.handle ? `@${profile.handle}` : user.email}
            {profile?.program && ` · ${profile.program}`}
            {profile?.gradYear && ` '${String(profile.gradYear).slice(2)}`}
          </p>
          <div className="mt-6 max-w-md">
            <div className="flex items-baseline justify-between gap-3">
              <p className="font-medium">
                Level {level.level} · <span className="marker">{level.name}</span>
              </p>
              <p className="font-mono text-xs text-ink-muted">
                <CountUp value={level.xp} /> XP
              </p>
            </div>
            <div className="mt-2 h-4 overflow-hidden rounded-full border-2 border-ink bg-off-white" role="progressbar" aria-label="Progress to next level" aria-valuemin={0} aria-valuemax={100} aria-valuenow={Math.round(level.progress * 100)}>
              <div className="xp-fill h-full rounded-full bg-g-blue" style={{ width: `${Math.max(4, level.progress * 100)}%` }} />
            </div>
            <p className="mt-2 text-sm text-ink-muted">
              {level.nextName ? `${level.toNext} XP to ${level.nextName}. Every check-in is worth 50.` : "Max level. Legend."}
            </p>
          </div>
        </div>

        <div className="pass-perforation hidden md:block" aria-hidden="true" />

        <div className="border-t-2 border-dashed border-ink bg-g-blue-pastel p-6 sm:p-8 md:border-t-0">
          <p className="font-mono text-xs uppercase">Next up</p>
          {next ? (
            <>
              <h2 className="mt-2 text-xl leading-snug font-medium">{next.event.title}</h2>
              <p className="mt-1 font-mono text-xs">{formatEventDate(next.event.startsAt, next.event.endsAt, next.event.timezone)}</p>
              {next.event.startsAt > now && <Countdown to={next.event.startsAt.toISOString()} endsAt={next.event.endsAt.toISOString()} className="mt-4" />}
              <div className="mt-5 flex flex-wrap gap-3">
                {next.status === "confirmed" && resolveFeatures(next.event.features).hub && (
                  <AppLink href={`/e/${next.event.slug}`} variant="pop">
                    Open the event portal <Icon name="arrow" size={18} />
                  </AppLink>
                )}
                <ButtonLink href={`/app/tickets/${next.id}`} variant={next.status === "confirmed" && resolveFeatures(next.event.features).hub ? "secondary" : "pop"}>
                  <Icon name="ticket" size={18} /> {next.status === "confirmed" ? "Show ticket" : "Waitlisted"}
                </ButtonLink>
              </div>
            </>
          ) : (
            <>
              <h2 className="mt-2 text-xl font-medium">No ticket yet</h2>
              <p className="mt-1 text-sm">Pick something on the calendar. Your ticket lands here.</p>
              <ButtonLink href="/app/events" variant="pop" className="mt-5">
                Browse events <Icon name="arrow" size={18} />
              </ButtonLink>
            </>
          )}
        </div>
      </section>

      {toRate[0] && (
        <Link
          href={`/app/tickets/${toRate[0].registrationId}#feedback`}
          className="pop-in group flex flex-wrap items-center gap-4 rounded-[var(--radius-card)] border-2 border-ink bg-g-yellow-pastel p-5 shadow-hard transition-[translate,box-shadow] duration-200 hover:-translate-y-0.5 hover:shadow-hard-lg"
        >
          <span aria-hidden="true" className="grid size-12 place-items-center rounded-full border-2 border-ink bg-white text-xl">?</span>
          <span className="min-w-0 flex-1">
            <span className="block font-mono text-xs uppercase">30 seconds</span>
            <span className="block text-lg font-medium">How was {toRate[0].title}?</span>
          </span>
          <span className="inline-flex items-center gap-1 font-medium">
            Rate it <Icon name="arrow" size={18} className="transition-transform group-hover:translate-x-1" />
          </span>
        </Link>
      )}

      <section aria-label="Your stats" className="grid grid-cols-2 gap-4 lg:grid-cols-4">
        <Stat label="Events attended" value={history.attended.length} tone="bg-g-blue-pastel" icon="calendar" />
        <Stat label="Month streak" value={streak.current} tone="bg-g-yellow-pastel" icon="flame" hint={streak.best > streak.current ? `Best: ${streak.best}` : undefined} flame={streak.current >= 2} />
        <Stat label="Badges" value={earned} suffix={` / ${badges.length}`} tone="bg-g-yellow-pastel" icon="medal" href="/app/badges" />
        <Stat label="Show-up rate" value={rate ?? 0} suffix={rate === null ? "" : "%"} display={rate === null ? "—" : undefined} tone="bg-g-green-pastel" icon="check" />
      </section>

      <div className="grid grid-cols-1 gap-6 lg:grid-cols-[minmax(0,1.4fr)_minmax(0,1fr)]">
        <TabCard tab="From the organisers" role="live" icon={<Icon name="megaphone" size={14} />}>
          {news.length === 0 ? (
            <EmptyState title="Nothing new" compact>
              Announcements from the core team show up here.
            </EmptyState>
          ) : (
            <ul className="space-y-3">
              {news.map((a) => (
                <li key={a.id} className={cn("rounded-2xl border-2 border-ink p-4", TONE[a.tone] ?? TONE.info)}>
                  <div className="flex flex-wrap items-center gap-2 font-mono text-[11px] uppercase">
                    {a.pinned && <span className="rounded-full bg-ink px-2 py-0.5 text-white">Pinned</span>}
                    {a.audience === "staff" && <span className="rounded-full px-2 ring-1 ring-ink/15">Staff</span>}
                    {a.publishedAt && <span>{SHORT.format(a.publishedAt)}</span>}
                  </div>
                  <h3 className="mt-1 font-medium">{a.title}</h3>
                  <div className="mt-1 text-sm leading-relaxed [&_a]:text-ink [&_a]:underline">
                    <RichText text={a.body} />
                  </div>
                </li>
              ))}
            </ul>
          )}
        </TabCard>

        <div className="space-y-6">
          <TabCard
            tab="Streak"
            role="celebrate"
            icon={<Icon name="flame" size={14} />}
            action={<span className="font-mono text-xs text-ink-muted uppercase">last 12 months</span>}
          >
            <div>
              <StreakStrip months={streak.months} now={now} />
            </div>
            <p className="mt-3 text-sm text-ink-muted">
              {streak.current > 0 ? `${streak.current} month${streak.current === 1 ? "" : "s"} in a row. Keep it alive this month.` : "Check in to any event this month to start a streak."}
            </p>
          </TabCard>

          <TabCard
            tab="Almost there"
            role="celebrate"
            icon={<Icon name="sparkle" size={14} />}
            action={
              <Link href="/app/badges" className="inline-flex min-h-8 items-center font-medium underline underline-offset-4">
                All badges
              </Link>
            }
          >
            <ul className="space-y-3">
              {almost.map((b) => (
                <li key={b.id} className="flex items-center gap-3">
                  <BadgeMedal badge={b} size={52} />
                  <div className="min-w-0">
                    <p className="font-medium">{b.name}</p>
                    <p className="text-sm text-ink-muted">{b.description}</p>
                    <p className="font-mono text-[11px] text-ink-muted uppercase">{b.progressLabel}</p>
                  </div>
                </li>
              ))}
            </ul>
          </TabCard>
        </div>
      </div>
    </div>
  );
}

function Stat({
  label,
  value,
  suffix = "",
  display,
  tone,
  icon,
  hint,
  href,
  flame,
}: {
  label: string;
  value: number;
  suffix?: string;
  display?: string;
  tone: string;
  icon: Parameters<typeof Icon>[0]["name"];
  hint?: string;
  href?: string;
  flame?: boolean;
}) {
  const body = (
    <>
      <span className={cn("grid size-10 place-items-center rounded-xl border-2 border-ink bg-white", flame && "flame-flicker")}>
        <Icon name={icon} size={20} />
      </span>
      <p className="mt-3 text-3xl font-medium tabular-nums">
        {display ?? (
          <>
            <CountUp value={value} />
            {suffix}
          </>
        )}
      </p>
      <p className="text-sm font-medium">{label}</p>
      {hint && <p className="font-mono text-[11px] text-ink-muted uppercase">{hint}</p>}
    </>
  );
  const cls = cn("rounded-[var(--radius-tile)] border-2 border-ink p-4 shadow-hard transition-[translate,box-shadow]", tone, href && "hover:-translate-y-0.5 hover:shadow-hard-lg");
  return href ? (
    <Link href={href} className={cn(cls, "block")}>
      {body}
    </Link>
  ) : (
    <div className={cls}>{body}</div>
  );
}
