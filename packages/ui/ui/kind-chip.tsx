import type { EventKind } from "@gdg/core/db/schema";
import { cn } from "./cn";

/** Colour + icon + text, so meaning never relies on colour alone (WCAG 1.4.1). */
const KIND: Record<EventKind, { label: string; bg: string; tone: string; icon: string }> = {
  workshop: { label: "Workshop", bg: "bg-g-blue-pastel", tone: "tone-blue", icon: "M4 6h16M4 12h10M4 18h7" },
  talk: { label: "Talk", bg: "bg-g-yellow-pastel", tone: "tone-yellow", icon: "M5 5h14v10H9l-4 4z" },
  hackathon: { label: "Hackathon", bg: "bg-g-red-pastel", tone: "tone-red", icon: "M8 7l-5 5 5 5M16 7l5 5-5 5" },
  study_jam: { label: "Study Jam", bg: "bg-g-green-pastel", tone: "tone-green", icon: "M4 5h7v14H4zM13 5h7v14h-7z" },
  meetup: { label: "Meetup", bg: "bg-g-blue-pastel", tone: "tone-blue", icon: "M8 11a3 3 0 100-6 3 3 0 000 6zM16 11a3 3 0 100-6 3 3 0 000 6zM3 19c0-3 3-5 5-5s5 2 5 5M11 19c0-3 3-5 5-5s5 2 5 5" },
  social: { label: "Social", bg: "bg-g-yellow-pastel", tone: "tone-yellow", icon: "M12 20s-7-4.5-7-10a4 4 0 017-2.6A4 4 0 0119 10c0 5.5-7 10-7 10z" },
  devfest: { label: "DevFest", bg: "bg-g-green-pastel", tone: "tone-green", icon: "M12 3l2.5 6H21l-5.2 3.8 2 6.2L12 15.2 6.2 19l2-6.2L3 9h6.5z" },
};

/**
 * A label, not a sticker: a filled pill with a hairline, so the card and its buttons keep the heavy ink outline.
 * `onCover` gives a white pill with an ink outline for sitting on top of cover art.
 */
export function KindChip({ kind, className, onCover = false }: { kind: EventKind; className?: string; onCover?: boolean }) {
  const k = KIND[kind];
  return (
    <span
      className={cn(
        "inline-flex items-center gap-1.5 rounded-full px-3 py-1 text-sm font-medium",
        onCover ? "border-2 border-ink bg-white" : cn("ring-1 ring-ink/15", k.bg),
        className,
      )}
    >
      <svg aria-hidden="true" viewBox="0 0 24 24" width={16} height={16} fill="none" stroke="currentColor" strokeWidth={2} strokeLinecap="round" strokeLinejoin="round">
        <path d={k.icon} />
      </svg>
      {k.label}
    </span>
  );
}

export const kindLabel = (kind: EventKind) => KIND[kind].label;

/** The kind's colour role as a tone utility (tone-blue etc., brand.css), so a card can colour itself by kind. */
export const kindTone = (kind: EventKind) => KIND[kind].tone;
