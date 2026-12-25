import Link from "next/link";
import type { CSSProperties, ReactNode } from "react";
import { EventCard } from "@/components/event-card";
import { eventHref } from "@/lib/event-href";
import { ByteJourney } from "@/components/landing/byte-journey";
import { HeroByteMobile, HeroCollage } from "@/components/landing/hero-collage";
import { MeetByte } from "@/components/landing/meet-byte";
import { PersonAvatar, TONES } from "@gdg/ui/team/person-avatar";
import { TapeMarquee } from "@/components/landing/marquee";
import { Magnetic } from "@gdg/ui/motion/magnetic";
import { PointerSection } from "@gdg/ui/motion/pointer-section";
import { Tilt } from "@gdg/ui/motion/tilt";
import { ButtonLink } from "@gdg/ui/ui/button";
import { CountUp } from "@gdg/ui/ui/count-up";
import {
  BracketsMotif,
  DotsMotif,
  HalfDiscMotif,
  LineIcon,
  SlashesMotif,
  SquiggleMotif,
  StarMotif,
} from "@gdg/ui/ui/illustrations";
import { MonoLabel } from "@gdg/ui/ui/mono-label";
import { NotchCard } from "@gdg/ui/ui/notch-card";
import { communityLink, socialLinks } from "@/components/nav";
import { getLiveEvent, getNextStartingEvent, getStats, getUpcomingEvents } from "@gdg/core/modules/events";
import { getShowcase } from "@gdg/core/modules/projects";
import { ProjectCard } from "@/components/project-card";
import { Suspense } from "react";
import { getCurrentTeam } from "@gdg/core/modules/members";
import { NoEventsYet } from "@/components/events/no-events";
import { FromTheRoom } from "@/components/reels/from-the-room";

const topics = [
  "Android",
  "Flutter",
  "Firebase",
  "Google Cloud",
  "Gemini API",
  "Web",
  "Kotlin",
  "Machine Learning",
  "Open Source",
  "UI/UX",
  "DevFest",
] as const;

// The event kinds the platform supports (db/schema EventKind).
const formats = ["Workshops", "Talks", "Hackathons", "Study Jams", "Meetups", "Socials", "DevFest"] as const;

/** One headline word rising in on load; `d` is its stagger in ms. */
function Word({ d, children }: { d: number; children: ReactNode }) {
  return (
    <span className="rise-in" style={{ "--d": `${d}ms` } as CSSProperties}>
      {children}
    </span>
  );
}

const programmes = [
  {
    title: "Workshops",
    body: "Hands-on sessions on Android, Web, Cloud and AI, run by students and invited speakers. Bring a laptop, leave with something that runs.",
    bg: "bg-g-blue-pastel",
    icon: "workshop",
    wide: true,
  },
  { title: "Study Jams", body: "Multi-week cohorts that take you through a learning path together.", bg: "bg-g-green-pastel", icon: "studyJam" },
  { title: "Hackathons", body: "Build something real in a weekend, in teams, with mentors.", bg: "bg-g-red-pastel", icon: "hackathon" },
  { title: "DevFest", body: "Our flagship community conference.", bg: "bg-g-yellow-pastel", icon: "devfest", wide: true },
] as const;

const steps = [
  { n: 1, title: "Sign in with Google", body: "One tap with your Google account. No new password to remember.", dot: "bg-g-blue-ht", icon: "google" },
  { n: 2, title: "Register for an event", body: "Grab a seat in seconds. If it's full, join the waitlist and we'll move you up automatically.", dot: "bg-g-red-ht", icon: "ticket" },
  { n: 3, title: "Show your QR at the door", body: "Your ticket lives in your dashboard. A volunteer scans it and you're in.", dot: "bg-g-green-ht", icon: "qr" },
] as const;

const instagram = socialLinks.find((s) => s.label === "Instagram");
const linkedin = socialLinks.find((s) => s.label === "LinkedIn");

export default function HomePage() {
  return (
    <>
      <Suspense fallback={null}>
        <LiveBanner />
      </Suspense>

      {/* ---------- Hero ---------- */}
      <PointerSection aria-label="Introduction" className="relative overflow-hidden bg-g-blue-pastel">
        <div aria-hidden="true" className="absolute inset-0 bg-dots" />
        {/* Brand-blue dots light up around the cursor */}
        <div aria-hidden="true" className="absolute inset-0 bg-dots-spot" />
        <div className="relative mx-auto grid max-w-6xl gap-10 px-4 py-12 sm:px-6 lg:grid-cols-[1.1fr_1fr] lg:items-center lg:py-20">
          <div className="parallax scroll-recede" style={{ "--depth": 0.35 } as CSSProperties}>
            <NotchCard notchWidth={140} notchHeight={76} className="pop-in drop-shadow-[8px_8px_0_var(--color-ink)]">
              <NextEventPill />
              <h1 className="mt-5 text-[2.75rem] leading-[1.05] font-medium tracking-tight text-balance sm:text-6xl lg:text-7xl">
                <Word d={60}>
                  Build<span className="text-g-blue">.</span>
                </Word>{" "}
                <Word d={120}>
                  Learn<span className="text-g-red">.</span>
                </Word>{" "}
                <span className="font-bold">
                  <Word d={180}>Ship</Word>{" "}
                  <Word d={240}>
                    <span className="marker marker-draw" style={{ "--d": "500ms" } as CSSProperties}>
                      together
                    </span>
                    <span className="text-g-green">.</span>
                  </Word>
                </span>
              </h1>
              <p className="rise-in mt-6 max-w-xl text-lg text-ink-muted" style={{ "--d": "300ms" } as CSSProperties}>
                The student developer community at Graphic Era University, Dehradun. Workshops, study jams and hackathons,
                open to every student who wants to build.
              </p>
              <div className="rise-in mt-8 flex flex-wrap gap-3" style={{ "--d": "380ms" } as CSSProperties}>
                <Magnetic>
                  <ButtonLink href="/events" size="lg" variant="pop" className="group/cta">
                    See upcoming events
                    <LineIcon name="arrow" size={20} className="transition-transform group-hover/cta:translate-x-1" />
                  </ButtonLink>
                </Magnetic>
                <Magnetic>
                  <ButtonLink href={communityLink.href} size="lg" variant="secondary" target="_blank" rel="noopener noreferrer">
                    Join the community
                    <span className="sr-only">on WhatsApp (opens in a new tab)</span>
                  </ButtonLink>
                </Magnetic>
              </div>
            </NotchCard>
          </div>

          <HeroCollage />
          <HeroByteMobile />
        </div>
      </PointerSection>

      <TapeMarquee topics={topics} formats={formats} label="Topics and formats" />

      {/* ---------- Next up ---------- */}
      <section aria-labelledby="upcoming" className="mx-auto max-w-6xl px-4 py-16 sm:px-6">
        <div className="flex flex-wrap items-end justify-between gap-4">
          <div>
            <MonoLabel>{"// what's happening"}</MonoLabel>
            <h2 id="upcoming" className="reveal-clip mt-2 text-4xl font-medium tracking-tight sm:text-5xl">
              Next up
            </h2>
          </div>
          <ButtonLink href="/events" variant="secondary">
            All events
            <LineIcon name="arrow" size={18} />
          </ButtonLink>
        </div>
        <UpcomingEvents />
      </section>

      {/* Event clips (content/reels.ts). Nothing renders until there are some. */}
      <FromTheRoom />

      <Stats />

      {/* ---------- What we do ---------- */}
      <section aria-labelledby="what-we-do" className="relative mx-auto max-w-6xl px-4 py-16 sm:px-6">
        <div className="flex flex-wrap items-end justify-between gap-6">
          <div>
            <MonoLabel>{"// what we do"}</MonoLabel>
            <h2 id="what-we-do" className="reveal-clip mt-2 text-4xl font-medium tracking-tight sm:text-5xl">
              Four ways to level up
            </h2>
          </div>
          <SquiggleMotif className="mb-3 hidden sm:block" />
        </div>
        <ul className="stagger mt-10 grid gap-5 md:grid-cols-3">
          {programmes.map((p, i) => (
            <li key={p.title} className={"wide" in p && p.wide ? "md:col-span-2" : undefined}>
              <Tilt
                className={`group h-full overflow-hidden rounded-[var(--radius-card)] border-2 border-ink p-7 transition-shadow duration-200 hover:shadow-hard-lg ${p.bg}`}
              >
                <span className="grid size-14 place-items-center rounded-full border-2 border-ink bg-white transition-transform duration-300 group-hover:-rotate-12 group-hover:scale-110">
                  <LineIcon name={p.icon} />
                </span>
                <h3 className="mt-6 text-2xl font-medium">{p.title}</h3>
                <p className="mt-2 max-w-md">{p.body}</p>
                <TileMotif index={i} />
              </Tilt>
            </li>
          ))}
        </ul>
      </section>

      {/* ---------- Byte's journey: pinned 3D scroll story ---------- */}
      <ByteJourney />

      <Suspense fallback={null}>
        <ShowcaseStrip />
      </Suspense>

      {/* ---------- How it works ---------- */}

      <section aria-labelledby="how" className="border-y-2 border-ink bg-off-white">
        <div className="mx-auto max-w-6xl px-4 py-16 sm:px-6">
          <MonoLabel>{"// how it works"}</MonoLabel>
          <h2 id="how" className="reveal-clip mt-2 text-4xl font-medium tracking-tight sm:text-5xl">
            From curious to checked in
          </h2>
          <ol className="stagger relative mt-12 grid gap-10 md:grid-cols-3 md:gap-6">
            {/* dashed connector behind the step numbers */}
            {/* draws itself left to right as the section scrolls in */}
            <span aria-hidden="true" className="draw-x absolute top-8 right-[16%] left-[16%] hidden border-t-2 border-dashed border-ink md:block" />
            {steps.map((s) => (
              <li key={s.n} className="relative flex flex-col items-start md:items-center md:text-center">
                <span className={`spin-in relative grid size-16 place-items-center rounded-full border-2 border-ink text-2xl font-bold shadow-hard ${s.dot}`}>
                  {s.n}
                </span>
                <h3 className="mt-5 flex items-center gap-2 text-xl font-medium">
                  <LineIcon name={s.icon} size={22} />
                  {s.title}
                </h3>
                <p className="mt-2 max-w-xs text-ink-muted">{s.body}</p>
              </li>
            ))}
          </ol>
        </div>
      </section>

      <MeetByte />

      <TeamTeaser />

      {/* ---------- CTA ---------- */}
      <PointerSection aria-labelledby="cta" className="relative overflow-hidden bg-g-yellow-pastel">
        <div aria-hidden="true" className="absolute inset-0 bg-dots" />
        <div aria-hidden="true" className="absolute inset-0 bg-dots-spot" />
        <div className="relative mx-auto max-w-6xl px-4 py-16 sm:px-6 lg:py-24">
          <div aria-hidden="true" className="parallax absolute top-8 right-8 hidden sm:block" style={{ "--depth": 2.5 } as CSSProperties}>
            <StarMotif size={72} className="animate-float" />
          </div>
          <div aria-hidden="true" className="parallax absolute bottom-0 left-10 hidden sm:block" style={{ "--depth": 1.5 } as CSSProperties}>
            <HalfDiscMotif color="#4285f4" size={110} />
          </div>
          <div aria-hidden="true" className="parallax absolute top-1/2 left-6 hidden lg:block" style={{ "--depth": 3 } as CSSProperties}>
            <DotsMotif className="animate-float [animation-delay:-3s]" colors={["#34a853", "#5cdb6d", "#ffffff"]} />
          </div>
          <NotchCard notch="bottom-left" notchWidth={160} notchHeight={64} className="zoom-reveal mx-auto max-w-3xl drop-shadow-[8px_8px_0_var(--color-ink)]">
            <div className="text-center">
              <BracketsMotif className="spin-in mx-auto text-g-blue" />
              <h2 id="cta" className="mt-5 text-4xl font-medium tracking-tight text-balance sm:text-5xl">
                Your next build <span className="marker [--mark:var(--color-g-green-ht)]">starts here</span>.
              </h2>
              <p className="mx-auto mt-4 max-w-xl text-lg text-ink-muted">
                Every branch, every year, every level. If you want to make things with code, you belong here.
              </p>
              <div className="mt-8 flex flex-wrap justify-center gap-3">
                <Magnetic>
                  <ButtonLink href={communityLink.href} size="lg" variant="pop" target="_blank" rel="noopener noreferrer">
                    Join the community
                    <span className="sr-only">on WhatsApp (opens in a new tab)</span>
                  </ButtonLink>
                </Magnetic>
                {instagram ? (
                  <Magnetic>
                    <a
                      href={instagram.href}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="press inline-flex min-h-11 items-center justify-center gap-2 rounded-full border-2 border-ink bg-white px-7 py-3 text-lg font-medium transition-[transform,background-color] hover:bg-off-white [--press:var(--color-ink)]"
                    >
                      Follow @gdg.geu
                      <span className="sr-only">on Instagram (opens in a new tab)</span>
                    </a>
                  </Magnetic>
                ) : null}
                {linkedin ? (
                  <Magnetic>
                    <a
                      href={linkedin.href}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="press inline-flex min-h-11 items-center justify-center gap-2 rounded-full border-2 border-ink bg-g-blue-pastel px-7 py-3 text-lg font-medium transition-[transform,background-color] hover:bg-white [--press:var(--color-ink)]"
                    >
                      Follow on LinkedIn
                      <span className="sr-only">(opens in a new tab)</span>
                    </a>
                  </Magnetic>
                ) : null}
              </div>
            </div>
          </NotchCard>
        </div>
      </PointerSection>
    </>
  );
}

/** A red "live now" strip while an event is running, with check-ins counted as people arrive. */
async function LiveBanner() {
  const live = await getLiveEvent();
  if (!live) return null;
  return (
    <Link
      href={eventHref(live)}
      className="group flex items-center justify-center gap-3 border-b-2 border-ink bg-g-red-text px-4 py-2.5 text-sm font-medium text-white"
    >
      <span className="relative flex size-2.5" aria-hidden="true">
        <span className="absolute inline-flex size-full animate-ping rounded-full bg-white opacity-75" />
        <span className="relative inline-flex size-2.5 rounded-full bg-white" />
      </span>
      <span className="font-mono text-xs tracking-wide uppercase">Live now</span>
      <span className="truncate">{live.title}</span>
      <span className="hidden font-mono text-xs opacity-90 sm:inline">
        · {live.isOnline ? "Online · join from the hub" : `${live.venue ?? "On campus"} · ${live.checkedIn} checked in`}
      </span>
      <LineIcon name="arrow" size={16} className="shrink-0 transition-transform group-hover:translate-x-0.5" />
    </Link>
  );
}

/** The three newest showcase projects. Hidden until there is at least one. */
async function ShowcaseStrip() {
  const projects = (await getShowcase(3)).slice(0, 3);
  if (projects.length === 0) return null;
  return (
    <section aria-labelledby="fresh" className="mx-auto max-w-6xl px-4 py-16 sm:px-6">
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <MonoLabel>{"// fresh from the showcase"}</MonoLabel>
          <h2 id="fresh" className="reveal-clip mt-2 text-4xl font-medium tracking-tight sm:text-5xl">
            Shipped by members
          </h2>
        </div>
        <ButtonLink href="/showcase" variant="secondary" className="group/cta">
          See all projects
          <LineIcon name="arrow" size={18} className="transition-transform group-hover/cta:translate-x-1" />
        </ButtonLink>
      </div>
      <ul className="stagger mt-10 grid gap-6 md:grid-cols-3">
        {projects.map((p, i) => (
          <li key={p.id}>
            <ProjectCard project={p} index={i} />
          </li>
        ))}
      </ul>
    </section>
  );
}

/** "Next up" pill in the hero, linking to the soonest event that hasn't started (live ones get the banner). */
async function NextEventPill() {
  const next = await getNextStartingEvent();
  if (!next) {
    return <MonoLabel>Google Developer Groups on Campus</MonoLabel>;
  }
  return (
    <Link
      href={eventHref(next)}
      className="group inline-flex max-w-full items-center gap-2 rounded-full border-2 border-ink bg-off-white py-1 pr-4 pl-1.5 text-sm transition-colors hover:bg-g-green-pastel"
    >
      <span className="relative flex size-6 shrink-0 items-center justify-center rounded-full bg-ink">
        <span className="size-2 rounded-full bg-g-green-ht" />
      </span>
      <span className="font-mono text-xs tracking-wide whitespace-nowrap text-ink-muted uppercase">Next up</span>
      <span className="truncate font-medium">{next.title}</span>
      <span className="hidden font-mono text-xs whitespace-nowrap text-ink-muted sm:inline">· {shortDate(next.startsAt, next.timezone)}</span>
      <LineIcon name="arrow" size={16} className="shrink-0 transition-transform group-hover:translate-x-0.5" />
    </Link>
  );
}

/** "22 Dec" in the event's own time zone. */
function shortDate(d: Date, timeZone: string) {
  return new Intl.DateTimeFormat("en-IN", { day: "numeric", month: "short", timeZone }).format(d);
}

async function UpcomingEvents() {
  const events = await getUpcomingEvents(3);
  if (events.length === 0) {
    return (
      <div className="mt-8 rounded-[var(--radius-card)] border-2 border-dashed border-ink px-6">
        <NoEventsYet />
      </div>
    );
  }
  return (
    <ul className="stagger mt-10 grid gap-6 md:grid-cols-3">
      {events.map((e) => (
        <li key={e.id}>
          <EventCard event={e} />
        </li>
      ))}
    </ul>
  );
}

async function TeamTeaser() {
  const { members } = await getCurrentTeam();
  const organizers = members.filter((m) => m.domain === "leadership");
  if (!organizers.length) return null;
  return (
    <section aria-labelledby="team-teaser" className="mx-auto max-w-6xl px-4 py-16 sm:px-6">
      <div className="reveal grid items-center gap-8 rounded-[2rem] border-2 border-ink bg-white p-6 shadow-hard sm:p-10 md:grid-cols-[auto_1fr_auto]">
        {/* Wraps on phones: a single row of 88px avatars overflows a 375px screen past three organizers. */}
        <ul className="flex flex-wrap -space-x-5 gap-y-3" aria-hidden="true">
          {organizers.map((p, i) => (
            <li key={p.id} className="transition-transform duration-300 hover:-translate-y-2 hover:rotate-6" style={{ zIndex: organizers.length - i }}>
              <PersonAvatar person={p} tone={TONES[i % TONES.length]} size={88} />
            </li>
          ))}
        </ul>
        <div>
          <MonoLabel>{"// run by students"}</MonoLabel>
          <h2 id="team-teaser" className="mt-2 text-3xl font-medium tracking-tight sm:text-4xl">
            Say hi to the organizers
          </h2>
          <p className="mt-2 text-ink-muted">
            {organizers.map((p) => p.name).join(", ").replace(/, ([^,]*)$/, " and $1")} plan the sessions, find the speakers and keep the chapter going.
          </p>
        </div>
        <ButtonLink href="/team" variant="secondary" className="group/cta justify-self-start md:justify-self-end">
          Meet the team
          <LineIcon name="arrow" size={18} className="transition-transform group-hover/cta:translate-x-1" />
        </ButtonLink>
      </div>
    </section>
  );
}

async function Stats() {
  const stats = await getStats();
  // "A chapter that shows up" next to zeros says the opposite. The band appears once the first event has run.
  if (stats.events === 0) return null;
  const items = [
    { label: "Members", value: stats.members, bg: "bg-g-blue-ht", rot: "md:-rotate-2" },
    { label: "Events run", value: stats.events, bg: "bg-g-yellow-ht", rot: "md:rotate-1" },
    { label: "Check-ins", value: stats.checkIns, bg: "bg-g-green-ht", rot: "md:-rotate-1" },
  ];
  return (
    <section aria-labelledby="stats" className="relative overflow-hidden border-y-2 border-ink bg-ink py-16 text-white">
      <div className="mx-auto max-w-6xl px-4 sm:px-6">
        <div className="flex flex-wrap items-end justify-between gap-4">
          <div>
            <p className="font-mono text-sm tracking-wide text-white/70 uppercase">{"// by the numbers"}</p>
            <h2 id="stats" className="reveal-clip mt-2 text-4xl font-medium tracking-tight sm:text-5xl">
              A chapter that shows up
            </h2>
          </div>
          <SlashesMotif color="#57caff" className="hidden sm:block" />
        </div>
        <dl className="stagger mt-10 grid gap-6 sm:grid-cols-3">
          {items.map((i) => (
            <div
              key={i.label}
              className={`rounded-[var(--radius-card)] border-2 border-white p-7 text-ink hover:animate-wobble ${i.bg} ${i.rot}`}
            >
              <dt className="font-mono text-sm tracking-wide uppercase">{i.label}</dt>
              <dd className="mt-2 text-6xl font-bold tracking-tight">
                <CountUp value={i.value} />
              </dd>
            </div>
          ))}
        </dl>
      </div>
    </section>
  );
}

/** A different brand shape peeking out of each programme tile's corner. */
function TileMotif({ index }: { index: number }) {
  const cls = "pointer-events-none absolute transition-transform duration-500 group-hover:scale-110";
  switch (index % 4) {
    case 0:
      return <DotsMotif className={`${cls} right-7 bottom-7 hidden sm:block`} colors={["#4285f4", "#57caff", "#ffffff"]} />;
    case 1:
      return <StarMotif size={64} color="#5cdb6d" className={`${cls} -right-3 -bottom-3 group-hover:rotate-45`} />;
    case 2:
      return <HalfDiscMotif size={84} color="#ff7daf" className={`${cls} -right-3 -bottom-1`} />;
    default:
      return <BracketsMotif size={96} className={`${cls} right-6 bottom-6 hidden text-g-yellow-text sm:block`} />;
  }
}
