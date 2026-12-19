import type { Metadata } from "next";
import type { CSSProperties } from "react";
import { socialLinks } from "@/components/nav";
import { Magnetic } from "@gdg/ui/motion/magnetic";
import { PointerSection } from "@gdg/ui/motion/pointer-section";
import { Tilt } from "@gdg/ui/motion/tilt";
import { ButtonLink } from "@gdg/ui/ui/button";
import { DotsMotif, HalfDiscMotif, SlashesMotif, SparkleMotif, StarMotif } from "@gdg/ui/ui/illustrations";
import { MonoLabel } from "@gdg/ui/ui/mono-label";
import { PersonAvatar as Avatar, TONES, type Person } from "@gdg/ui/team/person-avatar";
import { getAlumni, getCurrentTeam, getOpenOpenings } from "@gdg/core/modules/members";
import Link from "next/link";

export const metadata: Metadata = {
  title: "Team",
  description: "Meet the organizers and core team of GDG on Campus Graphic Era University.",
};

const domainOrder = ["leadership", "faculty", "tech", "events", "design", "content", "pr", "ops"];
const domainLabel: Record<string, string> = {
  leadership: "Organizers", faculty: "Faculty advisor", tech: "Tech", events: "Events",
  design: "Design", content: "Content", pr: "Outreach & PR", ops: "Operations",
};

function OrganizerCard({ person, i }: { person: Person; i: number }) {
  const tone = TONES[i % TONES.length];
  return (
    <div className={`pop-in ${tone.tilt} transition-transform duration-300 hover:rotate-0`} style={{ "--d": `${150 + i * 120}ms` } as CSSProperties}>
      <Tilt className="rounded-[2rem]">
        <article
          className={`relative overflow-hidden rounded-[2rem] border-2 border-ink ${tone.pastel} p-6 shadow-hard transition-shadow hover:shadow-hard-lg`}
        >
          <div aria-hidden="true" className="absolute inset-0 bg-dots opacity-60" />
          <div className="relative flex flex-col items-center text-center">
            <div className="relative">
              <Avatar person={person} tone={tone} size={132} />
              <StarMotif size={34} color={tone.ht} className="absolute -top-2 -left-3 animate-spin-slow" />
            </div>
            <h3 className="mt-5 text-2xl font-medium">{person.name}</h3>
            <p
              className="mt-2 rounded-full border-2 border-ink bg-white px-3 py-0.5 font-mono text-xs tracking-wide uppercase"
              style={{ color: "#1e1e1e" }}
            >
              {person.title}
            </p>
            <p className="mt-3 text-sm text-ink-muted">GDG on Campus · Graphic Era University</p>
            {(person.githubUrl || person.linkedinUrl) && (
              <p className="mt-3 flex gap-4 text-sm font-medium">
                {person.githubUrl && (
                  <a className="underline underline-offset-4" href={person.githubUrl} rel="noopener noreferrer">
                    GitHub
                  </a>
                )}
                {person.linkedinUrl && (
                  <a className="underline underline-offset-4" href={person.linkedinUrl} rel="noopener noreferrer">
                    LinkedIn
                  </a>
                )}
              </p>
            )}
          </div>
        </article>
      </Tilt>
    </div>
  );
}

const CLOSES = new Intl.DateTimeFormat("en-IN", { day: "numeric", month: "short", timeZone: "Asia/Kolkata" });

const instagram = socialLinks.find((s) => s.label === "Instagram");

export default async function TeamPage() {
  const [{ term, members }, openings, alumni] = await Promise.all([getCurrentTeam(), getOpenOpenings(), getAlumni()]);
  const organizers = members.filter((m) => m.domain === "leadership");
  const groups = domainOrder
    .filter((d) => d !== "leadership")
    .map((d) => ({ domain: d, people: members.filter((m) => m.domain === d) }))
    .filter((g) => g.people.length > 0);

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

        <div className="relative mx-auto max-w-6xl px-4 pt-14 pb-10 text-center sm:px-6">
          <MonoLabel className="rise-in">Core team · {term}</MonoLabel>
          <h1 id="team-title" className="rise-in mt-3 text-5xl font-medium tracking-tight sm:text-6xl" style={{ "--d": "80ms" } as CSSProperties}>
            The humans behind <span className="marker marker-draw">the chapter</span>
          </h1>
          <p className="rise-in mx-auto mt-5 max-w-xl text-lg text-ink-muted" style={{ "--d": "160ms" } as CSSProperties}>
            Students who plan the workshops, book the labs, chase the speakers and stay back to pack up the chairs.
          </p>
        </div>

        <div className="relative mx-auto max-w-6xl px-4 pb-16 sm:px-6">
          {/* Keeps the outline h1 → h2 → h3 for screen readers; the cards make the heading obvious visually. */}
          <h2 className="sr-only">{domainLabel.leadership}</h2>
          {organizers.length === 0 ? (
            <p className="text-center text-ink-muted">The {term} organizers will be announced soon.</p>
          ) : (
            <ul className="stagger mx-auto grid max-w-5xl gap-8 sm:grid-cols-2 lg:grid-cols-3">
              {organizers.map((p, i) => (
                <li key={p.id}>
                  <OrganizerCard person={p} i={i} />
                </li>
              ))}
            </ul>
          )}
        </div>
      </PointerSection>

      {groups.length > 0 && (
        <div className="mx-auto max-w-6xl px-4 py-14 sm:px-6">
          {groups.map((g) => (
            <section key={g.domain} aria-labelledby={`d-${g.domain}`} className="mt-10 first:mt-0">
              <h2 id={`d-${g.domain}`} className="reveal-clip text-2xl font-medium">
                {domainLabel[g.domain] ?? g.domain}
              </h2>
              <ul className="stagger mt-4 grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
                {g.people.map((p, i) => (
                  <li key={p.id} className="flex items-center gap-4 rounded-[var(--radius-tile)] border-2 border-ink bg-white p-4 transition-[translate,box-shadow] duration-200 hover:-translate-y-1 hover:shadow-hard">
                    <Avatar person={p} tone={TONES[(i + 1) % TONES.length]} size={56} />
                    <div>
                      <p className="font-medium">{p.name}</p>
                      <p className="text-sm text-ink-muted">{p.title}</p>
                    </div>
                  </li>
                ))}
              </ul>
            </section>
          ))}
        </div>
      )}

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
