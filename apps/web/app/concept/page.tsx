import type { Metadata } from "next";
import type { ReactNode } from "react";
import { GdgLogo } from "@gdg/ui/brand/brand-lockup";
import { BuddyAvatar } from "@gdg/ui/buddy/buddy-avatar";
import { BlockLoader } from "@gdg/ui/motion/launch-screen";
import { MonoLabel } from "@gdg/ui/ui/mono-label";
import { cn } from "@gdg/ui/ui/cn";
import { LaunchDemo } from "./launch-demo";

// Design review board for the "Launchpad" direction. Not linked anywhere and not indexed.
// Every number and title on this page is placeholder content for layout, not real chapter data.
export const metadata: Metadata = {
  title: "Launchpad: design direction",
  robots: { index: false, follow: false },
};

/* ---------- small building blocks used on the board ---------- */

const ROLES = [
  { name: "Learn", hue: "Blue", bg: "bg-g-blue", pastel: "bg-g-blue-pastel", text: "text-g-blue-text", use: "Workshops, study jams, talks" },
  { name: "Build", hue: "Green", bg: "bg-g-green", pastel: "bg-g-green-pastel", text: "text-g-green-text", use: "Projects, portfolio, tasks" },
  { name: "Celebrate", hue: "Yellow", bg: "bg-g-yellow", pastel: "bg-g-yellow-pastel", text: "text-g-yellow-text", use: "Badges, streaks, certificates" },
  { name: "Live", hue: "Red", bg: "bg-g-red", pastel: "bg-g-red-pastel", text: "text-g-red-text", use: "Happening now, deadlines, alerts" },
];

function Section({ id, kicker, title, intro, children, dark }: { id: string; kicker: string; title: string; intro?: string; children: ReactNode; dark?: boolean }) {
  return (
    <section id={id} className={cn("px-5 py-16 sm:px-10 lg:py-24", dark && "bg-ink text-white")}>
      <div className="mx-auto max-w-6xl">
        <MonoLabel className={dark ? "text-white/60" : undefined}>{`// ${kicker}`}</MonoLabel>
        <h2 className="mt-3 text-4xl font-medium tracking-tight sm:text-5xl">{title}</h2>
        {intro && <p className={cn("mt-4 max-w-2xl text-lg leading-relaxed", dark ? "text-white/70" : "text-ink-muted")}>{intro}</p>}
        <div className="mt-10">{children}</div>
      </div>
    </section>
  );
}

/** A card with a coloured folder tab: the tab names what the card is about. */
function TabCard({ tab, tone, className, children }: { tab: string; tone: string; className?: string; children: ReactNode }) {
  return (
    <div className={cn("relative pt-7", className)}>
      <span className={cn("absolute top-0 left-5 rounded-t-xl border-2 border-b-0 border-ink px-3 pt-1 pb-2 font-mono text-xs tracking-wide uppercase", tone)}>{tab}</span>
      <div className="relative h-full rounded-tile border-2 border-ink bg-white p-5 shadow-hard">{children}</div>
    </div>
  );
}

/** Primary actions with colour: a hard shadow that the button presses into. */
function PopButton({ tone, children }: { tone: string; children: ReactNode }) {
  return (
    <button
      type="button"
      className={cn(
        "inline-flex min-h-11 items-center gap-2 rounded-full border-2 border-ink px-5 py-2 font-medium text-ink shadow-[4px_4px_0_0_var(--color-ink)] transition-[translate,box-shadow] duration-100 hover:-translate-y-0.5 hover:shadow-[6px_6px_0_0_var(--color-ink)] active:translate-x-1 active:translate-y-1 active:shadow-none",
        tone,
      )}
    >
      {children}
    </button>
  );
}

/** Ticket QR placeholder drawn from blocks (the real one is generated per registration). */
function BlockCode() {
  const cells = "1101011100101101011011101001110110100111010110110".split("");
  return (
    <div className="grid w-20 grid-cols-7 gap-0.5" aria-hidden="true">
      {cells.map((c, i) => (
        <span key={i} className={cn("aspect-square rounded-[2px]", c === "1" ? "bg-ink" : "bg-transparent")} />
      ))}
    </div>
  );
}

function Ticket({ title, when, tone, notch = "bg-off-white" }: { title: string; when: string; tone: string; notch?: string }) {
  return (
    <div className="flex overflow-hidden rounded-tile border-2 border-ink bg-white shadow-hard">
      <div className="flex-1 p-5">
        <span className={cn("inline-block rounded-full border-2 border-ink px-2.5 py-0.5 font-mono text-xs uppercase", tone)}>Ticket</span>
        <p className="mt-3 text-xl leading-tight font-medium tracking-tight">{title}</p>
        <p className="mt-1 text-sm text-ink-muted">{when}</p>
      </div>
      <div className="relative grid place-items-center border-l-2 border-dashed border-ink px-5">
        <span className={cn("absolute -top-3 -left-3 size-6 rounded-full border-2 border-ink", notch)} />
        <span className={cn("absolute -bottom-3 -left-3 size-6 rounded-full border-2 border-ink", notch)} />
        <BlockCode />
      </div>
    </div>
  );
}

function Streak({ days }: { days: boolean[] }) {
  return (
    <div className="flex gap-1.5" aria-label={`${days.filter(Boolean).length} of ${days.length} weeks active`}>
      {days.map((on, i) => (
        <span key={i} className={cn("size-7 rounded-lg border-2 border-ink", on ? ["bg-g-blue", "bg-g-red", "bg-g-yellow", "bg-g-green"][i % 4] : "bg-white")} />
      ))}
    </div>
  );
}

function Ring({ value }: { value: number }) {
  const c = 2 * Math.PI * 34;
  return (
    <svg viewBox="0 0 80 80" className="size-24 -rotate-90" aria-hidden="true">
      <circle cx="40" cy="40" r="34" fill="none" stroke="var(--color-off-white)" strokeWidth="10" />
      <circle cx="40" cy="40" r="34" fill="none" stroke="var(--color-g-green)" strokeWidth="10" strokeLinecap="round" strokeDasharray={c} strokeDashoffset={c * (1 - value)} />
    </svg>
  );
}

function Initials({ text, tone }: { text: string; tone: string }) {
  return <span className={cn("grid size-10 place-items-center rounded-full border-2 border-ink text-sm font-medium", tone)}>{text}</span>;
}

/* ---------- the board ---------- */

export default function ConceptPage() {
  return (
    <main className="bg-off-white text-ink">
      {/* Cover */}
      <header className="relative overflow-hidden bg-dots px-5 pt-10 pb-20 sm:px-10">
        <div className="mx-auto max-w-6xl">
          <GdgLogo className="h-9 w-auto" />
          <div className="mt-16 grid grid-cols-1 items-end gap-10 lg:grid-cols-[minmax(0,1.4fr)_minmax(0,1fr)]">
            <div>
              <MonoLabel>{"// Design direction · draft for review"}</MonoLabel>
              <h1 className="mt-4 text-6xl leading-[0.95] font-medium tracking-tight sm:text-8xl">
                Launch<span className="text-g-blue">pad</span>
              </h1>
              <p className="mt-6 max-w-xl text-xl leading-relaxed text-ink-muted">
                The chapter as a workshop you walk into: chunky <span className="marker">building blocks</span>, colour that always means something, and Byte as the guide on every screen.
              </p>
            </div>
            <ul className="grid gap-3">
              {[
                ["01", "Made, not templated", "Hand-drawn borders, sticker shadows and folder tabs, so it feels like a student club made it, on purpose."],
                ["02", "Colour has a job", "Each Google colour stands for one thing across all three apps. Never decoration alone."],
                ["03", "Byte is the guide", "Byte greets, explains, celebrates and apologises. Empty screens are never just empty."],
              ].map(([n, t, d]) => (
                <li key={n} className="flex gap-4 rounded-tile border-2 border-ink bg-white p-4 shadow-hard">
                  <span className="font-mono text-sm text-ink-muted">{n}</span>
                  <span>
                    <span className="block font-medium">{t}</span>
                    <span className="mt-1 block text-sm leading-relaxed text-ink-muted">{d}</span>
                  </span>
                </li>
              ))}
            </ul>
          </div>
        </div>
      </header>

      {/* Launch screen */}
      <Section
        id="launch"
        kicker="Opening the app"
        title="A launch screen with a story"
        intro="Four blocks drop into a launch pad, the pad opens and Byte rises out waving while the bar fills. It plays once per visit, takes about two seconds, and a click or Esc skips it. Visitors who prefer reduced motion never see it."
      >
        <div className="grid grid-cols-1 gap-8 lg:grid-cols-2">
          <LaunchDemo label="GDG Pass" />
          <LaunchDemo label="Console" />
        </div>
        <div className="mt-12 grid grid-cols-1 gap-6 md:grid-cols-[minmax(0,1fr)_minmax(0,2fr)]">
          <TabCard tab="Page change" tone="bg-g-blue-pastel">
            <div className="flex items-center gap-5">
              <BlockLoader size={44} />
              <p className="text-sm leading-relaxed text-ink-muted">Three blocks circle the pad while the next page loads. Replaces spinners everywhere.</p>
            </div>
          </TabCard>
          <TabCard tab="Loading content" tone="bg-g-green-pastel">
            <div className="grid gap-3" aria-hidden="true">
              <div className="flex items-center gap-3">
                <span className="skeleton size-12 rounded-full" />
                <span className="grid flex-1 gap-2">
                  <span className="skeleton h-4 w-2/3 rounded-md" />
                  <span className="skeleton h-3 w-1/3 rounded-md" />
                </span>
              </div>
              <span className="skeleton h-24 w-full rounded-tile" />
            </div>
          </TabCard>
        </div>
      </Section>

      {/* Colour and type */}
      <Section id="system" kicker="Colour and type" title="Four colours, four jobs" intro="The brand guide's colours stay exactly as they are. What changes is that each one now means the same thing everywhere.">
        <div className="grid grid-cols-1 gap-5 sm:grid-cols-2 lg:grid-cols-4">
          {ROLES.map((r) => (
            <div key={r.name} className="overflow-hidden rounded-tile border-2 border-ink bg-white shadow-hard">
              <div className={cn("h-24 border-b-2 border-ink", r.bg)} />
              <div className="flex">
                <div className={cn("w-6 border-r-2 border-ink", r.pastel)} />
                <div className="p-4">
                  <p className="text-2xl font-medium tracking-tight">{r.name}</p>
                  <p className={cn("font-mono text-xs uppercase", r.text)}>{r.hue}</p>
                  <p className="mt-2 text-sm leading-relaxed text-ink-muted">{r.use}</p>
                </div>
              </div>
            </div>
          ))}
        </div>
        <div className="mt-10 grid grid-cols-1 gap-5 lg:grid-cols-[minmax(0,2fr)_minmax(0,1fr)]">
          <div className="rounded-tile border-2 border-ink bg-white p-6 shadow-hard">
            <MonoLabel>Google Sans · display</MonoLabel>
            <p className="mt-2 text-7xl leading-none font-medium tracking-tight">Build. Ship.</p>
            <p className="mt-4 text-2xl tracking-tight">Section heading at 24</p>
            <p className="mt-2 max-w-prose leading-relaxed text-ink-muted">Body text at 16 with relaxed leading. Two weights only: regular for reading, medium for emphasis. No bold.</p>
          </div>
          <div className="rounded-tile border-2 border-ink bg-ink p-6 font-mono text-white shadow-hard">
            <p className="text-sm text-white/60">{"// Google Sans Code"}</p>
            <p className="mt-3 text-lg">
              <span className="text-g-blue-ht">const</span> you = <span className="text-g-green-ht">join</span>(<span className="text-g-yellow-ht">&quot;GDG&quot;</span>);
            </p>
            <p className="mt-3 text-sm leading-relaxed text-white/70">Labels, dates, codes and Byte&apos;s system lines.</p>
          </div>
        </div>
      </Section>

      {/* Components */}
      <Section id="components" kicker="Building blocks" title="Components for all three apps" intro="One set, shared by the site, GDG Pass and the Console. These become the Figma library.">
        <div className="grid grid-cols-1 gap-6 lg:grid-cols-3">
          <TabCard tab="Buttons" tone="bg-g-yellow-pastel">
            <div className="flex flex-wrap gap-3">
              <PopButton tone="bg-g-yellow">Register</PopButton>
              <PopButton tone="bg-g-blue-ht">Join a study jam</PopButton>
              <button type="button" className="min-h-11 rounded-full border-2 border-ink bg-ink px-5 font-medium text-white">Continue</button>
              <button type="button" className="min-h-11 rounded-full border-2 border-ink bg-white px-5 font-medium">Cancel</button>
              <button type="button" className="min-h-11 rounded-full px-4 font-medium underline decoration-2 underline-offset-4">Details</button>
            </div>
          </TabCard>
          <TabCard tab="Chips & tabs" tone="bg-g-blue-pastel">
            <div className="flex flex-wrap gap-2">
              {[
                ["Workshop", "bg-g-blue-pastel"],
                ["Hackathon", "bg-g-red-pastel"],
                ["Study Jam", "bg-g-green-pastel"],
                ["Talk", "bg-g-yellow-pastel"],
              ].map(([t, c]) => (
                <span key={t} className={cn("rounded-full border-2 border-ink px-3 py-1 text-sm font-medium", c)}>
                  {t}
                </span>
              ))}
            </div>
            <div className="mt-5 inline-flex rounded-full border-2 border-ink bg-off-white p-1" role="tablist" aria-label="Sample tabs">
              {["Upcoming", "Past", "Saved"].map((t, i) => (
                <span key={t} role="tab" aria-selected={i === 0} className={cn("rounded-full px-4 py-1.5 text-sm font-medium", i === 0 && "border-2 border-ink bg-white shadow-[2px_2px_0_0_var(--color-ink)]")}>
                  {t}
                </span>
              ))}
            </div>
          </TabCard>
          <TabCard tab="Form" tone="bg-g-green-pastel">
            <label className="block text-sm font-medium" htmlFor="c-email">
              Email
            </label>
            <input
              id="c-email"
              placeholder="you@geu.ac.in"
              className="mt-1.5 w-full rounded-xl border-2 border-ink bg-white px-3.5 py-2.5 outline-none transition-shadow focus:shadow-[4px_4px_0_0_var(--color-g-blue)]"
            />
            <p className="mt-1.5 text-sm text-ink-muted">Focus shows a blue sticker shadow.</p>
            <label className="mt-4 flex items-center justify-between gap-4 text-sm font-medium">
              Email me about new events
              <span className="relative h-7 w-12 rounded-full border-2 border-ink bg-g-green">
                <span className="absolute top-0.5 right-0.5 size-5 rounded-full border-2 border-ink bg-white" />
              </span>
            </label>
          </TabCard>

          <div className="lg:col-span-2">
            <Ticket title="Sample: Intro to Android study jam" when="Sat · 10:00 · Seminar Hall 2" tone="bg-g-blue-pastel" />
          </div>
          <TabCard tab="Byte says" tone="bg-g-red-pastel">
            <div className="flex items-start gap-3">
              <BuddyAvatar mood="happy" size={52} track={false} />
              <div className="rounded-2xl rounded-tl-sm border-2 border-ink bg-off-white px-3.5 py-2.5 text-sm leading-relaxed">You&apos;re registered! I&apos;ll remind you the day before.</div>
            </div>
          </TabCard>

          <TabCard tab="Stat" tone="bg-g-yellow-pastel">
            <MonoLabel>Registrations · sample</MonoLabel>
            <p className="mt-1 text-5xl font-medium tracking-tight tabular-nums">00</p>
            <div className="mt-4 flex h-14 items-end gap-1.5" aria-hidden="true">
              {[30, 45, 38, 60, 52, 80, 70].map((h, i) => (
                <span key={i} className={cn("flex-1 rounded-t-md border-2 border-b-0 border-ink", i === 5 ? "bg-g-yellow" : "bg-off-white")} style={{ height: `${h}%` }} />
              ))}
            </div>
          </TabCard>
          <TabCard tab="Streak & progress" tone="bg-g-green-pastel">
            <Streak days={[true, true, false, true, true, true, false]} />
            <div className="mt-5 h-4 overflow-hidden rounded-full border-2 border-ink bg-white">
              <div className="h-full w-3/5 border-r-2 border-ink bg-g-green" />
            </div>
            <p className="mt-2 text-sm text-ink-muted">Level progress</p>
          </TabCard>
          <TabCard tab="Empty state" tone="bg-g-blue-pastel">
            <div className="flex flex-col items-center py-2 text-center">
              <BuddyAvatar mood="thinking" size={64} track={false} />
              <p className="mt-3 font-medium">No tickets yet</p>
              <p className="mt-1 text-sm text-ink-muted">Pick an event and I&apos;ll keep your pass here.</p>
            </div>
          </TabCard>
        </div>
      </Section>

      {/* Screens */}
      <Section id="screens" kicker="Putting it together" title="GDG Pass home, rebuilt as a bento" intro="The member home becomes a grid of tiles, each with one job. Content below is placeholder only." dark>
        <div className="grid grid-cols-1 gap-5 text-ink md:grid-cols-6">
          <div className="relative overflow-hidden rounded-card border-2 border-ink bg-g-yellow-pastel p-7 md:col-span-4">
            <MonoLabel>{"// Good evening"}</MonoLabel>
            <p className="mt-2 max-w-md text-4xl leading-tight font-medium tracking-tight">Your next build starts Saturday.</p>
            <div className="mt-6 flex flex-wrap gap-3">
              <PopButton tone="bg-white">Open my ticket</PopButton>
              <PopButton tone="bg-g-yellow">Browse events</PopButton>
            </div>
            <div className="absolute -right-2 -bottom-3 hidden sm:block">
              <BuddyAvatar mood="wave" size={150} track={false} />
            </div>
          </div>
          <div className="flex flex-col items-center justify-center rounded-card border-2 border-ink bg-white p-6 md:col-span-2">
            <Ring value={0.6} />
            <p className="mt-3 font-medium">Level 3</p>
            <p className="text-sm text-ink-muted">60% to Level 4</p>
          </div>
          <div className="md:col-span-3">
            <Ticket title="Sample: Cloud hackathon" when="Next week · Lab 4" tone="bg-g-red-pastel" notch="bg-ink" />
          </div>
          <div className="rounded-card border-2 border-ink bg-white p-6 md:col-span-3">
            <MonoLabel>Streak</MonoLabel>
            <div className="mt-3">
              <Streak days={[true, true, true, false, true, true, true]} />
            </div>
            <div className="mt-5 flex -space-x-2">
              <Initials text="Me" tone="bg-g-blue-ht" />
              <Initials text="+" tone="bg-white" />
            </div>
          </div>
        </div>
      </Section>

      {/* What comes next */}
      <Section id="next" kicker="If you like it" title="What happens next">
        <ol className="grid grid-cols-1 gap-5 md:grid-cols-3">
          {[
            ["Roll it out", "Apply the system to the site, GDG Pass and the Console, screen by screen, and switch on the launch screen."],
            ["Trim", "Remove the pages you decide you don't need yet, so every screen left earns its place."],
            ["Figma library", "Rebuild these components and the launch screen frames in Figma once the Figma connector is authorised."],
          ].map(([t, d], i) => (
            <li key={t} className="rounded-tile border-2 border-ink bg-white p-5 shadow-hard">
              <span className={cn("grid size-9 place-items-center rounded-lg border-2 border-ink font-mono text-sm", ["bg-g-blue", "bg-g-green", "bg-g-yellow"][i])}>{i + 1}</span>
              <p className="mt-3 text-lg font-medium">{t}</p>
              <p className="mt-1 text-sm leading-relaxed text-ink-muted">{d}</p>
            </li>
          ))}
        </ol>
      </Section>
    </main>
  );
}
