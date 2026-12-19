import type { Metadata } from "next";
import { EventCard } from "@/components/event-card";
import { Button } from "@gdg/ui/ui/button";
import { DotsMotif, GlobeMotif, SlashesMotif, SparkleMotif } from "@gdg/ui/ui/illustrations";
import { KindChip } from "@gdg/ui/ui/kind-chip";
import { MonoLabel } from "@gdg/ui/ui/mono-label";
import { NotchCard } from "@gdg/ui/ui/notch-card";

export const metadata: Metadata = { title: "Design system", robots: { index: false } };

const swatches = [
  ["Blue 500", "bg-g-blue", "#4285F4"], ["Green 500", "bg-g-green", "#34A853"], ["Yellow 600", "bg-g-yellow", "#F9AB00"], ["Red 500", "bg-g-red", "#EA4335"],
  ["Halftone Blue", "bg-g-blue-ht", "#57CAFF"], ["Halftone Green", "bg-g-green-ht", "#5CDB6D"], ["Halftone Yellow", "bg-g-yellow-ht", "#FFD427"], ["Halftone Red", "bg-g-red-ht", "#FF7DAF"],
  ["Pastel Blue", "bg-g-blue-pastel", "#C3ECF6"], ["Pastel Green", "bg-g-green-pastel", "#CCF6C5"], ["Pastel Yellow", "bg-g-yellow-pastel", "#FFE7A5"], ["Pastel Red", "bg-g-red-pastel", "#F8D8D8"],
  ["Off White", "bg-off-white", "#F0F0F0"], ["Black 02 (text)", "bg-ink", "#1E1E1E"],
] as const;

const sample = {
  slug: "design-sample", title: "Intro to Flutter", summary: "Build your first cross-platform app in an afternoon.",
  kind: "workshop" as const, startsAt: new Date("2027-01-18T04:30:00Z"), endsAt: new Date("2027-01-18T07:30:00Z"),
  timezone: "Asia/Kolkata", venue: "CSIT Block, Lab 3", isOnline: false, capacity: 60,
};

/** Living reference for contributors: tokens and components from the brand guide (DESIGN.md §16). */
export default function DesignPage() {
  return (
    <div className="mx-auto max-w-6xl space-y-14 px-4 py-12 sm:px-6">
      <header>
        <MonoLabel>Internal</MonoLabel>
        <h1 className="mt-2 text-4xl font-medium">Design system</h1>
        <p className="mt-2 text-ink-muted">Brand colours are for fills; Black 02 is for text. See DESIGN.md §16.3 for contrast ratios.</p>
      </header>

      <section aria-labelledby="colours">
        <h2 id="colours" className="text-2xl font-medium">Colour</h2>
        <ul className="mt-4 grid grid-cols-2 gap-4 sm:grid-cols-4">
          {swatches.map(([name, cls, hex]) => (
            <li key={name} className="overflow-hidden rounded-[var(--radius-tile)] border-2 border-ink">
              <div className={`h-16 ${cls}`} />
              <div className="p-3 text-sm">
                <p className="font-medium">{name}</p>
                <p className="font-mono text-ink-muted">{hex}</p>
              </div>
            </li>
          ))}
        </ul>
      </section>

      <section aria-labelledby="type">
        <h2 id="type" className="text-2xl font-medium">Typography</h2>
        <p className="mt-4 text-5xl font-medium">Google Sans <span className="font-bold">Bold</span></p>
        <p className="mt-2 text-lg">Body copy in Google Sans Regular. Mix regular and bold in headings so they don&apos;t get heavy.</p>
        <MonoLabel className="mt-2">Google Sans Code · dates, venues, metadata</MonoLabel>
      </section>

      <section aria-labelledby="components" className="space-y-6">
        <h2 id="components" className="text-2xl font-medium">Components</h2>
        <div className="flex flex-wrap gap-3">
          <Button>Primary</Button>
          <Button variant="secondary">Secondary</Button>
          <Button variant="ghost">Ghost</Button>
          <Button disabled>Disabled</Button>
        </div>
        <div className="flex flex-wrap gap-2">
          {(["workshop", "talk", "hackathon", "study_jam", "meetup", "social", "devfest"] as const).map((k) => (
            <KindChip key={k} kind={k} />
          ))}
        </div>
        <div className="grid gap-6 md:grid-cols-2">
          <NotchCard fill="#c3ecf6">
            <h3 className="text-2xl font-medium">NotchCard, top-right</h3>
            <p className="mt-2">The signature outlined container from the brand guide.</p>
          </NotchCard>
          <NotchCard notch="bottom-left" fill="#ffe7a5">
            <h3 className="text-2xl font-medium">NotchCard, bottom-left</h3>
            <p className="mt-2">Rotated variant for visual rhythm.</p>
          </NotchCard>
        </div>
        <div className="max-w-sm">
          {/* inert: the sample's slug isn't a real event, so its link must not be clickable. */}
          <div inert>
            <EventCard event={sample} />
          </div>
        </div>
        <div className="flex flex-wrap items-center gap-8 text-ink">
          <GlobeMotif />
          <DotsMotif />
          <SlashesMotif />
          <SparkleMotif />
        </div>
      </section>
    </div>
  );
}
