import { StarMotif } from "@gdg/ui/ui/illustrations";
import { cn } from "@gdg/ui/ui/cn";

const SEP_COLORS = ["#4285f4", "#ea4335", "#f9ab00", "#34a853"];

/**
 * One endless ticker band. The list renders twice for a seamless loop; the copy is aria-hidden so
 * screen readers hear it once. Pauses on hover. Under reduced motion it stops and wraps instead.
 */
function Band({ items, tone, reverse, className }: { items: readonly string[]; tone: "ink" | "yellow"; reverse?: boolean; className?: string }) {
  const row = (hidden: boolean) => (
    <ul
      aria-hidden={hidden || undefined}
      className={cn("flex shrink-0 items-center gap-6 pr-6 motion-reduce:flex-wrap motion-reduce:justify-center", hidden && "motion-reduce:hidden")}
    >
      {items.map((t, i) => (
        <li key={t} className="flex items-center gap-6 whitespace-nowrap">
          <span className="text-2xl font-medium sm:text-3xl">{t}</span>
          <StarMotif size={22} color={SEP_COLORS[(i + (reverse ? 2 : 0)) % SEP_COLORS.length]} />
        </li>
      ))}
    </ul>
  );
  return (
    <div
      className={cn(
        "group overflow-hidden border-y-2 border-ink py-4",
        tone === "ink" ? "bg-ink text-white" : "bg-g-yellow-ht text-ink",
        className,
      )}
    >
      <div className={cn("flex w-max group-hover:[animation-play-state:paused] motion-reduce:w-full", reverse ? "animate-marquee-rev" : "animate-marquee")}>
        {row(false)}
        {row(true)}
      </div>
    </div>
  );
}

/** Two crossing "tape" bands, scrolling in opposite directions. */
export function TapeMarquee({ topics, formats, label }: { topics: readonly string[]; formats: readonly string[]; label: string }) {
  return (
    <section aria-label={label} className="relative overflow-hidden bg-white py-10 sm:py-14">
      <Band items={formats} tone="yellow" reverse className="relative -mx-8 rotate-[2.5deg]" />
      <Band items={topics} tone="ink" className="relative -mx-8 -mt-6 -rotate-[2deg] shadow-hard-lg" />
    </section>
  );
}
