import type { Metadata } from "next";
import type { CSSProperties } from "react";
import { socialLinks } from "@/components/nav";
import { BadgeDefs, LanyardBadge, TONE } from "@/components/team/lanyard-badge";
import { MENTORS, ORGANIZER_SLOTS, SQUADS, TEAM_TERM, type Squad } from "@/lib/team-roster";
import { Magnetic } from "@gdg/ui/motion/magnetic";
import { PointerSection } from "@gdg/ui/motion/pointer-section";
import { ButtonLink } from "@gdg/ui/ui/button";
import { DotsMotif, HalfDiscMotif, SlashesMotif, SparkleMotif, StarMotif } from "@gdg/ui/ui/illustrations";
import { MonoLabel } from "@gdg/ui/ui/mono-label";
import { getAlumni, getOpenOpenings } from "@gdg/core/modules/members";
import Link from "next/link";

export const metadata: Metadata = {
  title: "Team",
  description: "Meet the organizers, core team and mentor of GDG on Campus Graphic Era University.",
};

const domainLabel: Record<string, string> = {
  leadership: "Organizers", faculty: "Faculty advisor", tech: "Tech", events: "Events",
  design: "Design", content: "Content", pr: "Outreach & PR", ops: "Operations",
};

const strapFor = (i: number) => 52 + ((i * 37) % 3) * 14;

/**
 * Cards flow and grow to fill each row, sized by headcount: one person ~20rem, two ~34rem, three or more full
 * width. Rows pack themselves (three singles side by side, a single beside a pair) with no empty cells.
 */
const headcount = (s: Squad) => s.leads.length + s.members.length;
const isWide = (s: Squad) => headcount(s) > 2;
const basis = (s: Squad) => (isWide(s) ? "basis-full" : headcount(s) === 2 ? "basis-full lg:basis-[34rem]" : "basis-full sm:basis-[20rem]");

function SquadSection({ squad, n }: { squad: Squad; n: number }) {
  const t = TONE[squad.tone];
  const wide = isWide(squad);
  // The vertical word needs a column; skip it where three large lead badges already fill the row.
  const word = wide && squad.leads.length < 3;
  const count = [
    `${squad.leads.length} ${squad.leads.length === 1 ? "lead" : "leads"}`,
    squad.members.length > 0 && `${squad.members.length} core ${squad.members.length === 1 ? "member" : "members"}`,
  ]
    .filter(Boolean)
    .join(" · ");
  return (
    <section
      id={squad.id}
      aria-labelledby={`${squad.id}-h`}
      className={`relative grow scroll-mt-24 overflow-hidden rounded-[2rem] border-2 border-ink ${t.pastel} p-5 sm:p-7 ${basis(squad)}`}
    >
      <div aria-hidden="true" className="absolute inset-0 bg-dots opacity-40" />
      <div className={`relative grid gap-6 ${word ? "md:grid-cols-[4.5rem_1fr]" : ""}`}>
        {word && (
          <p aria-hidden="true" className="squad-word hidden self-start text-7xl font-bold uppercase md:block" style={{ "--word": t.hex } as CSSProperties}>
            {squad.word ?? squad.name}
          </p>
        )}
        <div>
          <div className="flex flex-wrap items-end justify-between gap-3">
            <div>
              <p className="font-mono text-sm tracking-wide text-ink-muted uppercase">
                {String(n).padStart(2, "0")} / {String(SQUADS.length).padStart(2, "0")}
              </p>
              <h3 id={`${squad.id}-h`} className="mt-1 flex items-center gap-3 text-3xl font-medium">
                <span aria-hidden="true" className={`size-4 shrink-0 rounded-full border-2 border-ink ${t.card}`} />
                {squad.name}
              </h3>
            </div>
            <p className="rounded-full border-2 border-ink bg-white px-3 py-1 text-sm font-medium">{count}</p>
          </div>

          {/* Leads first and larger; core members follow at a smaller size, so the order reads lead → member. */}
          <ul className="mt-4 flex flex-wrap items-start justify-center gap-x-9 gap-y-8 sm:justify-start">
            {squad.leads.map((m, i) => (
              <li key={m.name}>
                <LanyardBadge person={m} team={squad.word ?? squad.name} tone={squad.tone} index={i} strap={strapFor(i)} />
              </li>
            ))}
            {squad.members.map((m, i) => (
              <li key={m.name}>
                <LanyardBadge person={m} team={squad.word ?? squad.name} tone={squad.tone} size="md" index={squad.leads.length + i} strap={strapFor(squad.leads.length + i) + 30} />
              </li>
            ))}
          </ul>
        </div>
      </div>
    </section>
  );
}

const CLOSES = new Intl.DateTimeFormat("en-IN", { day: "numeric", month: "short", timeZone: "Asia/Kolkata" });

const instagram = socialLinks.find((s) => s.label === "Instagram");

export default async function TeamPage() {
  const [openings, alumni] = await Promise.all([getOpenOpenings(), getAlumni()]);
  const people = SQUADS.reduce((n, s) => n + s.leads.length + s.members.length, 0);

  return (
    <>
      <BadgeDefs />
      <PointerSection aria-labelledby="team-title" className="relative overflow-hidden border-b-2 border-ink bg-g-yellow-pastel">
        <div aria-hidden="true" className="absolute inset-0 bg-dots" />
        <div aria-hidden="true" className="absolute inset-0 bg-dots-spot" />
        <div aria-hidden="true" className="parallax absolute top-10 right-[8%] hidden md:block" style={{ "--depth": "18px" } as CSSProperties}>
          <HalfDiscMotif size={90} color="#4285f4" />
        </div>
        <div aria-hidden="true" className="parallax absolute bottom-10 left-[6%] hidden md:block" style={{ "--depth": "-14px" } as CSSProperties}>
          <SlashesMotif color="#ea4335" />
        </div>
        <div aria-hidden="true" className="parallax absolute top-28 left-[7%] hidden lg:block" style={{ "--depth": "10px" } as CSSProperties}>
          <SparkleMotif size={40} />
        </div>

        <div className="relative mx-auto max-w-6xl px-4 pt-14 pb-8 text-center sm:px-6">
          <MonoLabel className="rise-in">Meet the team · {TEAM_TERM}</MonoLabel>
          <h1 id="team-title" className="rise-in mt-3 text-5xl font-medium tracking-tight sm:text-6xl" style={{ "--d": "80ms" } as CSSProperties}>
            The humans behind <span className="marker marker-draw">the chapter</span>
          </h1>
          <p className="rise-in mx-auto mt-5 max-w-xl text-lg text-ink-muted" style={{ "--d": "160ms" } as CSSProperties}>
            Students who plan the workshops, chase the speakers, design the posters and keep every session running.
          </p>
          <nav aria-label="On this page" className="rise-in mt-7 flex flex-wrap justify-center gap-2" style={{ "--d": "240ms" } as CSSProperties}>
            {[
              ["#organizers", "Organizers"],
              ["#team", `Team · ${people}`],
              ["#mentor", "Mentor"],
            ].map(([href, label]) => (
              <a key={href} href={href} className="inline-flex min-h-10 items-center rounded-full border-2 border-ink bg-white px-4 font-medium transition-[translate,box-shadow] hover:-translate-y-0.5 hover:shadow-hard">
                {label}
              </a>
            ))}
          </nav>
        </div>

        {/* ---------- Organizers: frames hang from a rail until they're announced ---------- */}
        <section id="organizers" aria-labelledby="organizers-h" className="relative mx-auto max-w-6xl scroll-mt-24 px-4 pb-16 sm:px-6">
          <h2 id="organizers-h" className="text-center font-mono text-sm tracking-wide uppercase">
            Organizers
          </h2>
          <div aria-hidden="true" className="badge-rail mx-auto mt-4 h-2.5 max-w-4xl rounded-full border-2 border-ink" />
          <ul className="-mt-1 flex flex-wrap justify-center gap-x-10 gap-y-8">
            {Array.from({ length: ORGANIZER_SLOTS }, (_, i) => (
              <li key={i}>
                <LanyardBadge tone={(["blue", "red", "green"] as const)[i % 3]} index={i} strap={44 + (i === 1 ? 26 : 0)} entrance="load" />
              </li>
            ))}
          </ul>
          <p className="mt-8 text-center text-ink-muted">The {TEAM_TERM} organizers will be announced soon.</p>
        </section>
      </PointerSection>

      {/* ---------- Team, squad by squad ---------- */}
      <section id="team" aria-labelledby="team-h" className="relative scroll-mt-20 overflow-x-clip">
        <div className="border-b-2 border-ink bg-off-white">
          <nav aria-label="Teams" className="mx-auto flex max-w-6xl gap-2 overflow-x-auto px-4 py-3 [scrollbar-width:none] sm:px-6 md:flex-wrap md:justify-center md:overflow-visible">
            {SQUADS.map((s) => (
              <a
                key={s.id}
                href={`#${s.id}`}
                className="inline-flex min-h-9 shrink-0 items-center gap-2 rounded-full border-2 border-ink bg-white px-3 text-sm font-medium transition-[translate,box-shadow] hover:-translate-y-0.5 hover:shadow-hard"
              >
                <span aria-hidden="true" className={`size-2.5 rounded-full ${TONE[s.tone].card}`} />
                {s.name}
              </a>
            ))}
          </nav>
        </div>
        <div className="mx-auto max-w-6xl px-4 pt-14 sm:px-6">
          <MonoLabel className="reveal">Core team · {TEAM_TERM}</MonoLabel>
          <h2 id="team-h" className="reveal-clip mt-2 text-4xl font-medium sm:text-5xl">
            The team
          </h2>
          <p className="reveal mt-3 max-w-2xl text-lg text-ink-muted">
            {SQUADS.length} teams, each run by its leads with core members alongside.
          </p>
          <div className="mt-8 flex flex-wrap gap-6 pb-16">
            {SQUADS.map((s, i) => (
              <SquadSection key={s.id} squad={s} n={i + 1} />
            ))}
          </div>
        </div>
      </section>

      {/* ---------- Mentor ---------- */}
      <section id="mentor" aria-labelledby="mentor-h" className="relative scroll-mt-20 overflow-hidden border-y-2 border-ink bg-ink text-white">
        <div aria-hidden="true" className="absolute inset-0 bg-dots opacity-20" />
        <StarMotif size={44} color="#ffd427" className="absolute top-10 right-[10%] hidden animate-spin-slow md:block" />
        <div className="relative mx-auto grid max-w-6xl items-center gap-10 px-4 py-16 sm:px-6 md:grid-cols-[1fr_auto]">
          <div className="reveal">
            <MonoLabel className="text-white/70">Mentor</MonoLabel>
            <h2 id="mentor-h" className="mt-2 text-4xl font-medium sm:text-5xl">
              In our corner
            </h2>
            <p className="mt-4 max-w-md text-lg text-white/80">
              {MENTORS.map((m) => m.name).join(" and ")} {MENTORS.length === 1 ? "mentors" : "mentor"} the {TEAM_TERM} core team.
            </p>
          </div>
          <ul className="on-dark flex flex-wrap justify-center gap-8">
            {MENTORS.map((m, i) => (
              <li key={m.name}>
                <LanyardBadge person={m} tone="yellow" index={i} strap={70} />
              </li>
            ))}
          </ul>
        </div>
      </section>

      {alumni.length > 0 && (
        <section aria-labelledby="alumni-title" className="border-y-2 border-ink bg-off-white">
          <div className="mx-auto max-w-6xl px-4 py-14 sm:px-6">
            <MonoLabel>Alumni</MonoLabel>
            <h2 id="alumni-title" className="reveal-clip mt-2 text-3xl font-medium">Teams before us</h2>
            <p className="mt-2 max-w-xl text-ink-muted">The people who ran the chapter in earlier years.</p>
            <div className="mt-8 grid gap-8 md:grid-cols-2">
              {alumni.map((t) => (
                <section key={t.term} aria-labelledby={`term-${t.term}`}>
                  <h3 id={`term-${t.term}`} className="font-mono text-sm tracking-wide uppercase">{t.term}</h3>
                  <ul className="mt-3 divide-y divide-ink/10 rounded-[var(--radius-tile)] border-2 border-ink bg-white">
                    {t.people.map((p, i) => (
                      <li key={`${p.name}-${i}`} className="flex items-baseline justify-between gap-4 px-4 py-2.5">
                        {p.handle ? (
                          <Link href={`/u/${p.handle}`} className="font-medium underline-offset-4 hover:underline">{p.name}</Link>
                        ) : (
                          <span className="font-medium">{p.name}</span>
                        )}
                        <span className="text-right text-sm text-ink-muted">{p.title}</span>
                      </li>
                    ))}
                  </ul>
                </section>
              ))}
            </div>
          </div>
        </section>
      )}

      {/* ---------- Join ---------- */}
      <section aria-labelledby="join-title" className="mx-auto max-w-6xl px-4 py-16 sm:px-6">
        <div className="reveal relative overflow-hidden rounded-[2rem] border-2 border-ink bg-ink p-8 text-white sm:p-12">
          <DotsMotif className="absolute top-8 right-8 hidden sm:block" colors={["#57caff", "#ff7daf", "#ffd427"]} />
          <MonoLabel className="text-white/70">Want in?</MonoLabel>
          <h2 id="join-title" className="mt-2 max-w-2xl text-3xl font-medium sm:text-4xl">
            Help run workshops, design posters, write code for this site, or host a session.
          </h2>
          <p className="mt-4 max-w-xl text-white/80">
            {openings.length > 0
              ? "We're recruiting for the roles below. Volunteers who show up become the next core team."
              : "Tell us what you'd like to work on. Volunteers who show up become the next core team."}
          </p>
          {openings.length > 0 && (
            <ul className="mt-8 grid gap-4 sm:grid-cols-2">
              {openings.map((o) => (
                <li key={o.id} className="flex flex-col rounded-[var(--radius-tile)] border-2 border-white/25 bg-white/5 p-5">
                  <p className="font-mono text-xs tracking-wide text-white/60 uppercase">{domainLabel[o.domain] ?? o.domain}</p>
                  <h3 className="mt-1 text-xl font-medium">{o.title}</h3>
                  <p className="mt-2 flex-1 text-sm text-white/80">{o.description}</p>
                  <p className="mt-4 flex flex-wrap items-center gap-3 text-sm">
                    {o.applyUrl ? (
                      <a href={o.applyUrl} target="_blank" rel="noopener noreferrer" className="rounded-full bg-white px-4 py-1.5 font-medium text-ink transition-transform hover:-translate-y-0.5">
                        Apply<span className="sr-only"> for {o.title} (opens in a new tab)</span>
                      </a>
                    ) : (
                      <span className="text-white/70">Talk to us at the next event</span>
                    )}
                    {o.closesAt && <span className="text-white/60">Closes {CLOSES.format(o.closesAt)}</span>}
                  </p>
                </li>
              ))}
            </ul>
          )}
          <div className="mt-8 flex flex-wrap gap-3">
            {instagram && (
              <Magnetic>
                <ButtonLink href={instagram.href} variant="secondary">
                  DM us on Instagram
                </ButtonLink>
              </Magnetic>
            )}
            <Magnetic>
              <ButtonLink href="/events" variant="secondary">
                Come to an event first
              </ButtonLink>
            </Magnetic>
          </div>
        </div>
      </section>
    </>
  );
}
