import type { Metadata } from "next";
import type { CSSProperties } from "react";
import { socialLinks } from "@/components/nav";
import { LanyardBadge, TONE } from "@/components/team/lanyard-badge";
import { MENTORS, ORGANIZERS, SQUADS, TEAM_TERM, type Squad } from "@/lib/team-roster";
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

/** Leads hang high on short cords; core members hang lower, at staggered heights, so each beam reads as a skyline. */
const leadCord = (i: number) => 26 + (i % 2) * 18;
const memberCord = (i: number) => [86, 124, 62][i % 3];

/**
 * Cards flow and grow to fill each row, sized by headcount: one person ~20rem, two ~34rem, three or more full
 * width. Rows pack themselves (three singles side by side, a single beside a pair) with no empty cells.
 */
const headcount = (s: Squad) => s.leads.length + s.members.length;
const isWide = (s: Squad) => headcount(s) > 2;
const basis = (s: Squad) => (isWide(s) ? "basis-full" : headcount(s) === 2 ? "basis-full lg:basis-[34rem]" : "basis-full sm:basis-[20rem]");

/** Flat vector 3D primitives that bob behind a squad's badges. Decorative. */
const SHAPES = [
  // cube
  <svg key="cube" viewBox="0 0 100 100" className="size-full">
    <path d="M50 8 90 30 50 52 10 30Z" fill="#8ab4f8" stroke="#1e1e1e" strokeWidth="3" strokeLinejoin="round" />
    <path d="M10 30v40l40 22V52Z" fill="#4285f4" stroke="#1e1e1e" strokeWidth="3" strokeLinejoin="round" />
    <path d="M90 30v40L50 92V52Z" fill="#1a5bc4" stroke="#1e1e1e" strokeWidth="3" strokeLinejoin="round" />
  </svg>,
  // sphere
  <svg key="sphere" viewBox="0 0 100 100" className="size-full">
    <circle cx="50" cy="50" r="40" fill="#34a853" />
    <path d="M50 10a40 40 0 0 1 0 80 26 40 0 0 0 0-80Z" fill="#1e7e3a" />
    <ellipse cx="36" cy="34" rx="9" ry="6" fill="#fff" opacity=".55" />
    <circle cx="50" cy="50" r="40" fill="none" stroke="#1e1e1e" strokeWidth="3" />
  </svg>,
  // half disc on a plinth
  <svg key="disc" viewBox="0 0 120 80" className="size-full">
    <path d="M10 60a50 50 0 0 1 100 0Z" fill="#ea4335" stroke="#1e1e1e" strokeWidth="3" />
    <path d="M10 60h100v12H10Z" fill="#b3261e" stroke="#1e1e1e" strokeWidth="3" />
  </svg>,
  // sparkle
  <svg key="spark" viewBox="0 0 40 40" className="size-full">
    <path d="M20 2l5 13 13 5-13 5-5 13-5-13-13-5 13-5Z" fill="#f9ab00" stroke="#1e1e1e" strokeWidth="2.5" strokeLinejoin="round" />
  </svg>,
];
// Below the beam and clear of the header, along the squad card's side edges.
const SHAPE_SPOTS = ["bottom-28 left-4 size-16", "top-[46%] right-4 size-12", "bottom-32 right-5 size-20", "top-[54%] left-4 size-10"];

function FloatShapes({ n }: { n: number }) {
  return (
    <>
      {[0, 1].map((k) => (
        <span
          key={k}
          aria-hidden="true"
          className={`float-shape absolute z-0 hidden lg:block ${SHAPE_SPOTS[(n + k * 2) % SHAPE_SPOTS.length]}`}
          style={{ "--bob": `${6 + k * 1.5}s`, "--bob-d": `${-n * 0.9}s` } as CSSProperties}
        >
          {SHAPES[(n + k) % SHAPES.length]}
        </span>
      ))}
    </>
  );
}

function SquadSection({ squad, n }: { squad: Squad; n: number }) {
  const t = TONE[squad.tone];
  const team = squad.word ?? squad.name;
  // Leads hang in the middle of the beam, core members either side of them.
  const half = Math.ceil(squad.members.length / 2);
  const row = [
    ...squad.members.slice(0, half).map((m, i) => ({ m, lead: false, i })),
    ...squad.leads.map((m, i) => ({ m, lead: true, i })),
    ...squad.members.slice(half).map((m, i) => ({ m, lead: false, i: half + i })),
  ];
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
      className={`relative grow scroll-mt-24 overflow-hidden rounded-[2rem] border-2 border-ink ${t.pastel} px-5 pt-5 pb-8 sm:px-7 sm:pt-7 ${basis(squad)}`}
    >
      <div aria-hidden="true" className="absolute inset-0 bg-dots opacity-40" />
      {/* Floor the badges cast their shadows on. */}
      <div aria-hidden="true" className="absolute inset-x-0 bottom-0 h-24 border-t-2 border-dashed border-ink/15 bg-ink/[0.045]" />
      {headcount(squad) > 1 && <FloatShapes n={n} />}

      <div className="relative">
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

        <ul className="mt-7 flex flex-wrap items-start justify-center gap-x-[2.4rem] gap-y-6">
          {row.map(({ m, lead, i }, k) => (
            // On a phone the row becomes a column: leads go first there.
            <li key={m.name} className={lead ? "max-sm:order-first" : undefined}>
              <LanyardBadge
                person={m}
                team={team}
                tone={squad.tone}
                size={lead ? "lg" : "md"}
                index={k}
                strap={lead ? leadCord(i) : memberCord(i)}
              />
            </li>
          ))}
        </ul>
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
          <div aria-hidden="true" className="badge-rail mx-auto mt-4 h-4 max-w-4xl rounded-md border-2 border-ink" />
          <ul className="mt-1 flex flex-wrap justify-center gap-x-12 gap-y-8">
            {ORGANIZERS.map((m, i) => (
              <li key={m.name}>
                <LanyardBadge
                  person={m}
                  tone={(["blue", "red", "green"] as const)[i % 3]}
                  index={i}
                  strap={40 + (i === 1 ? 34 : 0)}
                  entrance="load"
                  beam={false}
                  priority
                />
              </li>
            ))}
          </ul>
          <p className="mt-8 text-center text-ink-muted">The student organizers leading GDG on Campus GEU in {TEAM_TERM}.</p>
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
                <LanyardBadge person={m} tone="yellow" index={i} strap={40} />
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
