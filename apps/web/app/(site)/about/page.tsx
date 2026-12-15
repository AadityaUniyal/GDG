import type { Metadata } from "next";
import Link from "next/link";
import type { CSSProperties, ReactNode } from "react";
import { CodeWindow } from "@/components/landing/code-window";
import { ButtonLink } from "@gdg/ui/ui/button";
import { HalfDiscMotif, LineIcon, StarMotif } from "@gdg/ui/ui/illustrations";
import { MonoLabel } from "@gdg/ui/ui/mono-label";
import { NotchCard } from "@gdg/ui/ui/notch-card";
import { ROLES, type Role } from "@gdg/ui/ui/roles";
import { TabCard } from "@gdg/ui/ui/tab-card";

// White on the brand fills is 3.1–3.9:1, too low for 18px text. The darker "-text" shades give 5–5.8:1;
// yellow keeps ink text (DESIGN.md colour roles).
const NUMBER_FILL: Record<Role, string> = {
  learn: "bg-g-blue-text text-white",
  build: "bg-g-green-text text-white",
  live: "bg-g-red-text text-white",
  celebrate: "bg-g-yellow text-ink",
};

export const metadata: Metadata = {
  title: "About",
  description:
    "Who we are, what we stand for, and the ideas we borrow from Google to run a student developer community at Graphic Era University.",
};

/*
 * Facts on this page come from two public sources, linked in the footnote:
 *  - Google's community page (developers.google.com/community) for what GDG on Campus is for.
 *  - Google's "Ten things we know to be true" (about.google/company-info/philosophy) for the principle titles,
 *    quoted word for word. The "for us" lines are the chapter's own reading of them.
 * Nothing here claims history, numbers or people; those live on the stats strip and the Team page.
 */
const PHILOSOPHY_URL = "https://about.google/company-info/philosophy/";
const COMMUNITY_URL = "https://developers.google.com/community";

const beliefs: { role: Role; title: string; body: string }[] = [
  {
    role: "build",
    title: "Learn by building",
    body: "A tutorial is the start, not the goal. We want every session to end with something you made yourself and can run.",
  },
  {
    role: "learn",
    title: "Learn from each other",
    body: "Students teach students. Whoever figured something out last month is often the best person to explain it this month.",
  },
  {
    role: "celebrate",
    title: "Open to everyone",
    body: "Every branch, every year, every level. If you want to make things with technology, you belong here.",
  },
];

/** Google's numbering and wording, so readers can check them against the source. */
const principles: { n: number; quote: string; forUs: string; role: Role }[] = [
  {
    n: 1,
    quote: "Focus on the user and all else will follow.",
    forUs: "We start from a real person's problem, on campus or off it, and not from the technology we want to try. Every project begins with one question: who is this for?",
    role: "learn",
  },
  {
    n: 3,
    quote: "Fast is better than slow.",
    forUs: "Get a small version working first, then make it better. Shipping something rough teaches more than planning something perfect.",
    role: "live",
  },
  {
    n: 4,
    quote: "Democracy on the web works.",
    forUs: "Google points to open source here, and so do we: share code in the open, review each other's work, and learn from projects built by many hands.",
    role: "build",
  },
  {
    n: 9,
    quote: "You can be serious without a suit.",
    forUs: "Sessions are informal and no question is too basic. Good work does not need a stiff room.",
    role: "celebrate",
  },
  {
    n: 10,
    quote: "Great just isn't good enough.",
    forUs: "When something works, we ask how to make it better: cleaner code, a clearer talk, a smoother event next time.",
    role: "build",
  },
];

/** What a semester in the chapter looks like, using what the site and GDG Pass actually do. */
const loop: { role: Role; label: string; title: string; body: string }[] = [
  { role: "learn", label: "01", title: "Learn", body: "Join a workshop or a multi-week study jam. Register here, show your QR at the door." },
  { role: "build", label: "02", title: "Build", body: "Turn it into a project at a hackathon, in a team, with mentors around." },
  { role: "live", label: "03", title: "Ship", body: "Show what you made at community events and DevFest, and get feedback from people who build too." },
  { role: "celebrate", label: "04", title: "Get recognised", body: "Check-ins build your streak. Badges and certificates collect in your GDG Pass." },
];

/**
 * Answers here describe how this site and GDG Pass actually work, so they can't drift from policy.
 * Not answered yet because they need the chapter leads to confirm: whether every event is free,
 * whether students from other colleges can attend, and the reporting contact for conduct issues.
 */
const FAQ: { q: string; a: ReactNode }[] = [
  {
    q: "Is this run by Google?",
    a: "No. The chapter is run by Graphic Era students and is part of Google's GDG on Campus programme, which supports it with materials and connections. We are not Google and don't speak for it.",
  },
  {
    q: "Do I need to know how to code?",
    a: "No. Every event page shows its level. Beginner sessions assume you're starting from zero, and the “Before you come” checklist tells you what to install so you don't spend the session on setup.",
  },
  {
    q: "How do I register for an event?",
    a: (
      <>
        Open the event from <Link href="/events" className="underline underline-offset-4">Events</Link>, sign in with your Google account and press Register. Your ticket, with the QR code we scan at the door, lives in GDG Pass.
      </>
    ),
  },
  {
    q: "What if an event is full?",
    a: "If the organisers turned on a waitlist, join it. When someone cancels, the next person on the list gets their seat automatically, oldest first.",
  },
  {
    q: "Do I get a certificate?",
    a: "When an event gives certificates, they go to everyone who checked in at the door. You'll find them in GDG Pass, and each one has a link anyone can use to verify it.",
  },
  {
    q: "Where do the slides and code go afterwards?",
    a: "On the event's own page, under Resources, once the organisers add them. Attendees also get a short feedback form; organisers read every answer.",
  },
  {
    q: "How do I join the core team?",
    a: (
      <>
        Come to events and help out. When we&apos;re recruiting, open roles are listed on the <Link href="/team" className="underline underline-offset-4">Team page</Link> with how to apply.
      </>
    ),
  },
];

function Section({ id, label, title, intro, children }: { id: string; label: string; title: ReactNode; intro?: ReactNode; children: ReactNode }) {
  return (
    <section aria-labelledby={id} className="mx-auto max-w-6xl px-4 py-16 sm:px-6">
      <MonoLabel>{label}</MonoLabel>
      <h2 id={id} className="reveal-clip mt-2 max-w-3xl text-4xl font-medium tracking-tight text-balance sm:text-5xl">
        {title}
      </h2>
      {intro && <p className="reveal mt-4 max-w-2xl text-lg text-ink-muted">{intro}</p>}
      {children}
    </section>
  );
}

export default function AboutPage() {
  return (
    <>
      {/* ---------- Intro ---------- */}
      <section aria-labelledby="about" className="relative overflow-hidden border-b-2 border-ink bg-g-green-pastel">
        <div aria-hidden="true" className="absolute inset-0 bg-dots" />
        <div className="relative mx-auto grid max-w-6xl items-center gap-10 px-4 py-14 sm:px-6 lg:grid-cols-[1.15fr_1fr] lg:py-20">
          <div>
            <MonoLabel className="rise-in">{"// about us"}</MonoLabel>
            <h1 id="about" className="mt-3 text-5xl leading-[1.05] font-medium tracking-tight text-balance sm:text-6xl">
              <span className="rise-in" style={{ "--d": "100ms" } as CSSProperties}>
                A campus community
              </span>{" "}
              <span className="rise-in" style={{ "--d": "250ms" } as CSSProperties}>
                for people who{" "}
                <span className="marker marker-draw font-bold [--mark:var(--color-g-yellow-ht)]" style={{ "--d": "800ms" } as CSSProperties}>
                  build
                </span>
                .
              </span>
            </h1>
            <p className="rise-in mt-6 max-w-xl text-lg" style={{ "--d": "450ms" } as CSSProperties}>
              GDG on Campus Graphic Era University is the student chapter of Google Developer Groups at Graphic Era University,
              Dehradun. Google describes the programme as a way for students to gain hands-on experience, build skills and lay a
              foundation for a tech career. We take that literally: we learn by building, and we do it together.
            </p>
            <p className="rise-in mt-6 flex max-w-xl gap-3 rounded-[var(--radius-tile)] border-2 border-ink bg-white p-4 text-sm shadow-hard" style={{ "--d": "600ms" } as CSSProperties}>
              <LineIcon name="google" size={22} className="mt-0.5 shrink-0 text-g-blue" />
              <span>
                <strong className="font-medium">Run by students, supported by Google.</strong> The chapter is organised by student
                volunteers as part of the Google Developer Groups programme. We are not Google: our events, projects and opinions
                are our own.
              </span>
            </p>
          </div>
          <div aria-hidden="true" className="relative hidden lg:block">
            <StarMotif size={56} className="absolute -top-8 right-6 animate-float" />
            <HalfDiscMotif size={84} color="#4285f4" className="absolute -bottom-6 -left-4 animate-float [animation-delay:-2s]" />
            <div className="pop-in" style={{ "--d": "300ms" } as CSSProperties}>
              <CodeWindow className="rotate-2" />
            </div>
          </div>
        </div>
      </section>

      {/* ---------- What we stand for ---------- */}
      <Section id="beliefs" label="// what we stand for" title="Three things we believe">
        <ul className="stagger mt-10 grid gap-6 md:grid-cols-3">
          {beliefs.map((b) => (
            <li key={b.title}>
              <TabCard tab={ROLES[b.role].label} role={b.role} className="h-full" bodyClassName="transition-transform duration-200 hover:-translate-y-1">
                <h3 className="text-2xl font-medium">{b.title}</h3>
                <p className="mt-2 text-ink-muted">{b.body}</p>
              </TabCard>
            </li>
          ))}
        </ul>
      </Section>

      {/* ---------- How Google works, and what we borrow ---------- */}
      <div className="border-y-2 border-ink bg-ink text-white">
        <section aria-labelledby="principles" className="mx-auto max-w-6xl px-4 py-16 sm:px-6">
          <p className="font-mono text-sm tracking-wide text-white/70 uppercase">{"// how we work"}</p>
          <h2 id="principles" className="reveal-clip mt-2 max-w-3xl text-4xl font-medium tracking-tight text-balance sm:text-5xl">
            Ideas we borrow from the way Google works
          </h2>
          <p className="reveal mt-4 max-w-2xl text-lg text-white/80">
            Google keeps a short public list it calls &ldquo;Ten things we know to be true&rdquo;. Five of them translate well to
            a student community. The quotes are Google&apos;s; the &ldquo;for us&rdquo; lines are how we apply them.
          </p>
          <ol className="stagger mt-10 grid gap-5 md:grid-cols-2 lg:grid-cols-3">
            {principles.map((p, i) => (
              <li
                key={p.n}
                className={`group relative flex flex-col rounded-[var(--radius-card)] border-2 border-white bg-white p-6 text-ink transition-[translate,box-shadow] duration-200 hover:-translate-y-1 hover:shadow-[6px_6px_0_0_var(--color-g-yellow)] ${i === 0 ? "lg:col-span-2" : ""}`}
              >
                <span
                  className={`grid size-12 place-items-center rounded-full border-2 border-ink font-mono text-lg font-bold transition-transform duration-300 group-hover:-rotate-12 ${NUMBER_FILL[p.role]}`}
                >
                  {p.n}
                </span>
                <blockquote cite={PHILOSOPHY_URL} className="mt-5 text-2xl leading-snug font-medium">
                  &ldquo;{p.quote}&rdquo;
                </blockquote>
                <p className="mt-4 border-t-2 border-dashed border-ink/20 pt-4 text-ink-muted">
                  <span className="font-mono text-xs tracking-wide text-ink uppercase">For us · </span>
                  {p.forUs}
                </p>
              </li>
            ))}
          </ol>
          <p className="mt-8 text-sm text-white/70">
            Principle titles quoted from Google&apos;s{" "}
            <a href={PHILOSOPHY_URL} target="_blank" rel="noopener noreferrer" className="underline underline-offset-4 hover:text-white">
              Ten things we know to be true<span className="sr-only"> (opens in a new tab)</span>
            </a>
            , numbered as Google numbers them.
          </p>
        </section>
      </div>

      {/* ---------- How the chapter works ---------- */}
      <Section
        id="loop"
        label="// how a semester goes"
        title="Learn, build, ship, repeat"
        intro="The same loop Byte walks through on the home page, and what this site and your GDG Pass do at each step."
      >
        <ol className="stagger relative mt-12 grid gap-6 sm:grid-cols-2 lg:grid-cols-4">
          <span aria-hidden="true" className="draw-x absolute top-7 right-[12%] left-[12%] hidden border-t-2 border-dashed border-ink lg:block" />
          {loop.map((s) => (
            <li key={s.title} className="relative">
              <span className={`spin-in relative grid size-14 place-items-center rounded-full border-2 border-ink font-mono font-bold shadow-hard ${ROLES[s.role].pastel}`}>
                {s.label}
              </span>
              <h3 className="mt-5 text-xl font-medium">{s.title}</h3>
              <p className="mt-2 text-ink-muted">{s.body}</p>
            </li>
          ))}
        </ol>
      </Section>

      {/* ---------- FAQ ---------- */}
      <Section id="faq" label="Questions" title="Things people ask us">
        <div className="mt-8 max-w-3xl divide-y-2 divide-ink/10 rounded-[var(--radius-tile)] border-2 border-ink bg-white">
          {FAQ.map((f) => (
            <details key={f.q} className="group px-5 py-1">
              <summary className="flex cursor-pointer list-none items-center justify-between gap-4 py-3 text-lg font-medium [&::-webkit-details-marker]:hidden">
                {f.q}
                <span aria-hidden="true" className="grid size-7 shrink-0 place-items-center rounded-full border-2 border-ink transition-transform duration-200 group-open:rotate-45">
                  +
                </span>
              </summary>
              <p className="pb-4 text-ink-muted">{f.a}</p>
            </details>
          ))}
        </div>
      </Section>

      {/* ---------- Next steps ---------- */}
      <section aria-labelledby="next" className="mx-auto max-w-6xl px-4 pb-20 sm:px-6">
        <NotchCard notch="bottom-left" notchWidth={160} notchHeight={64} className="zoom-reveal drop-shadow-[8px_8px_0_var(--color-ink)]">
          <div className="grid items-center gap-6 md:grid-cols-[1fr_auto]">
            <div>
              <h2 id="next" className="text-3xl font-medium tracking-tight sm:text-4xl">
                Come and build something.
              </h2>
              <p className="mt-2 text-ink-muted">Find a session, meet the people who run the chapter, or read how we look after each other.</p>
            </div>
            <div className="flex flex-wrap gap-3">
              <ButtonLink href="/events" variant="pop" className="group/cta">
                See events
                <LineIcon name="arrow" size={18} className="transition-transform group-hover/cta:translate-x-1" />
              </ButtonLink>
              <ButtonLink href="/team" variant="secondary">
                Meet the team
              </ButtonLink>
              <ButtonLink href="/code-of-conduct" variant="ghost">
                Code of conduct
              </ButtonLink>
            </div>
          </div>
        </NotchCard>
        <p className="mt-6 text-sm text-ink-muted">
          Programme description paraphrased from{" "}
          <a href={COMMUNITY_URL} target="_blank" rel="noopener noreferrer" className="underline underline-offset-4 hover:text-ink">
            Google for Developers: Community<span className="sr-only"> (opens in a new tab)</span>
          </a>
          .
        </p>
      </section>
    </>
  );
}
