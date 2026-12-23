import type { Metadata } from "next";
import { Suspense } from "react";
import { computeBadges, LEVELS, XP } from "@gdg/core/modules/progress";
import { cn } from "@gdg/ui/ui/cn";
import { Icon } from "@/components/icons";
import { BadgeMedal } from "@/components/pass/badge-medal";
import { LevelRing } from "@/components/pass/level-ring";
import { PageHeader, Panel, Skeleton } from "@/components/pass/page-header";
import { StreakStrip } from "@/components/pass/streak-strip";
import { getMember, getProgress } from "@/lib/member";
import { EmptyState } from "@gdg/ui/ui/empty-state";

export const metadata: Metadata = { title: "Badges & streaks" };

export default function BadgesPage() {
  return (
    <div className="space-y-8">
      <PageHeader icon="medal" tone="bg-g-yellow-pastel" eyebrow="Progress" title="Badges & streaks" />
      <Suspense fallback={<div className="grid gap-4 md:grid-cols-3" aria-busy="true">{[0, 1, 2].map((i) => <Skeleton key={i} className="h-48" />)}</div>}>
        <Badges />
      </Suspense>
    </div>
  );
}

async function Badges() {
  const { user } = await getMember();
  const { now, history, level, streak } = await getProgress(user.id);
  const badges = computeBadges(history, now);
  const earned = badges.filter((b) => b.earned);
  const locked = badges.filter((b) => !b.earned);

  return (
    <>
      <div className="grid gap-6 lg:grid-cols-[1fr_1.3fr]">
        <Panel tone="bg-ink text-white" className="relative overflow-hidden">
          <div className="flex items-center gap-5">
            <LevelRing name={user.name} image={user.image} progress={level.progress} size={96} tone="#ffd427" />
            <div>
              <p className="font-mono text-xs text-white/70 uppercase">Level {level.level}</p>
              <p className="text-3xl font-medium">{level.name}</p>
              <p className="mt-1 font-mono text-sm text-white/80">{level.xp} XP</p>
            </div>
          </div>
          <ol className="mt-6 grid grid-cols-6 gap-1" aria-label="Levels">
            {LEVELS.map((l, i) => (
              <li key={l.name} title={`${l.name} · ${l.min} XP`} className={cn("h-2 rounded-full", i < level.level ? "bg-g-yellow-ht" : "bg-white/20")}>
                <span className="sr-only">
                  {l.name}, {l.min} XP{i < level.level ? ", reached" : ""}
                </span>
              </li>
            ))}
          </ol>
          <p className="mt-3 text-sm text-white/80">{level.nextName ? `${level.toNext} XP to ${level.nextName}.` : "You've reached the top level."}</p>
          <dl className="mt-5 grid grid-cols-2 gap-2 text-sm">
            <XpRow label="Check in to an event" value={XP.checkIn} />
            <XpRow label="Hackathon bonus" value={XP.hackathon} />
            <XpRow label="Volunteer certificate" value={XP.certificate.volunteer} />
            <XpRow label="Speak at an event" value={XP.certificate.speaker} />
          </dl>
        </Panel>

        <Panel>
          <div className="flex flex-wrap items-center justify-between gap-3">
            <h2 className="flex items-center gap-2 text-xl font-medium">
              <Icon name="flame" /> Monthly streak
            </h2>
            <p className="font-mono text-xs text-ink-muted uppercase">
              Current {streak.current} · Best {streak.best}
            </p>
          </div>
          <div className="mt-5">
            <StreakStrip months={streak.months} now={now} size="lg" />
          </div>
          <p className="mt-4 text-sm text-ink-muted">
            A month counts when you check in to at least one event (workshop, talk, study jam, anything). Registering alone doesn&apos;t count: showing up does.
          </p>
        </Panel>
      </div>

      <section aria-labelledby="earned">
        <h2 id="earned" className="font-mono text-sm text-ink-muted uppercase">
          Earned · {earned.length} of {badges.length}
        </h2>
        {earned.length === 0 ? (
          <div className="mt-3 pass-empty rounded-[var(--radius-tile)] border-2 border-dashed border-ink">
            <EmptyState title="No badges yet" mood="point">
              Your first badge, <span className="font-medium text-ink">First Commit</span>, unlocks the moment you&apos;re checked in at an event.
            </EmptyState>
          </div>
        ) : (
          <ul className="mt-3 grid grid-cols-2 gap-4 sm:grid-cols-3 lg:grid-cols-4">
            {earned.map((b, i) => (
              <li key={b.id} className="pop-in flex flex-col items-center rounded-[var(--radius-tile)] border-2 border-ink bg-white p-4 shadow-tone text-center" style={{ animationDelay: `${i * 60}ms` }}>
                <BadgeMedal badge={b} size={92} />
                <p className="mt-2 font-medium">{b.name}</p>
                <p className="text-sm text-ink-muted">{b.description}</p>
              </li>
            ))}
          </ul>
        )}
      </section>

      <section aria-labelledby="locked">
        <h2 id="locked" className="font-mono text-sm text-ink-muted uppercase">
          Still to unlock · {locked.length}
        </h2>
        <ul className="mt-3 grid grid-cols-2 gap-4 sm:grid-cols-3 lg:grid-cols-4">
          {locked.map((b) => (
            <li key={b.id} className="flex flex-col items-center rounded-[var(--radius-tile)] border-2 border-ink/25 bg-white/70 p-4 text-center">
              <BadgeMedal badge={b} size={80} />
              <p className="mt-2 font-medium">{b.name}</p>
              <p className="text-sm text-ink-muted">{b.description}</p>
              <p className="mt-1 font-mono text-[11px] text-ink-muted uppercase">{b.progressLabel}</p>
            </li>
          ))}
        </ul>
      </section>
    </>
  );
}

function XpRow({ label, value }: { label: string; value: number }) {
  return (
    <div className="rounded-xl bg-white/10 px-3 py-2">
      <dt className="text-white/80">{label}</dt>
      <dd className="font-mono font-medium text-g-yellow-ht">+{value} XP</dd>
    </div>
  );
}
