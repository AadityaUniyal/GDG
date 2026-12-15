import { ButtonLink } from "@gdg/ui/ui/button";
import { LineIcon } from "@gdg/ui/ui/illustrations";
import { socialLinks } from "@/components/nav";
import { reels } from "@/content/reels";
import { ReelToggle, ReelWall } from "./reel-wall";

const instagram = socialLinks.find((s) => s.label === "Instagram");

/**
 * Full-bleed band of muted event clips with the copy on top. Renders nothing until content/reels.ts has clips,
 * so the home page never shows an empty video frame.
 */
export function FromTheRoom() {
  if (reels.length === 0) return null;
  return (
    <section aria-labelledby="from-the-room" className="border-y-2 border-ink bg-ink text-white">
      <ReelWall reels={reels} className="relative isolate overflow-hidden">
        {/* Darkens the lower half so the copy stays readable over any footage (white on ink/85 is above 12:1). */}
        <div
          aria-hidden="true"
          className="pointer-events-none absolute inset-0 z-10 bg-linear-to-t from-ink/85 via-ink/40 to-transparent"
        />
        <div className="pointer-events-none relative z-20 mx-auto flex min-h-[78svh] max-w-6xl flex-col justify-end px-4 pt-28 pb-12 sm:px-6 lg:min-h-[85svh] lg:pb-16">
          <p className="font-mono text-sm tracking-wide text-white/80 uppercase">{"// from the room"}</p>
          <h2 id="from-the-room" className="mt-2 max-w-3xl text-4xl font-medium tracking-tight text-balance sm:text-6xl">
            This is what a GDG session looks like.
          </h2>
          <p className="mt-4 max-w-xl text-lg text-white/85">Clips from our workshops, hackathons and DevFest, filmed by the chapter.</p>
          <div className="pointer-events-auto mt-8 flex flex-wrap gap-3">
            <ButtonLink href="/events" size="lg" variant="pop" className="group/cta">
              Come to the next one
              <LineIcon name="arrow" size={20} className="transition-transform group-hover/cta:translate-x-1" />
            </ButtonLink>
            {instagram ? (
              <a
                href={instagram.href}
                target="_blank"
                rel="noopener noreferrer"
                className="inline-flex min-h-11 items-center justify-center rounded-full border-2 border-white px-7 py-3 text-lg font-medium text-white transition-colors hover:bg-white hover:text-ink"
              >
                More on Instagram
                <span className="sr-only"> (opens in a new tab)</span>
              </a>
            ) : null}
            {/* With the other controls, so the sticky header can never cover it. */}
            <ReelToggle className="self-center" />
          </div>
        </div>
      </ReelWall>
    </section>
  );
}

/** An event's own clips, shown on its page under the summary. */
export function EventRecap({ clips }: { clips: readonly (typeof reels)[number][] }) {
  if (clips.length === 0) return null;
  return (
    <section aria-labelledby="recap" className="mt-10">
      <h2 id="recap" className="text-2xl font-medium">
        Recap
      </h2>
      <ReelWall
        reels={clips}
        className="relative mt-4 aspect-[4/5] overflow-hidden rounded-[var(--radius-tile)] border-2 border-ink bg-ink shadow-hard sm:aspect-video"
      />
    </section>
  );
}
