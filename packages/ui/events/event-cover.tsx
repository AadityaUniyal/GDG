import type { ReactNode } from "react";
import { resolveTheme, type EventBanner, type EventColour } from "@gdg/core/db/schema/event-settings";
import { cn } from "../ui/cn";

/**
 * An event's cover: the brand guide's banner templates (docs/EVENT-PLATFORM-PLAN.md §11), drawn as one SVG
 * in a single colour family. A full pastel ground with halftone dots, filled accent shapes in the family's core and
 * halftone colours, and ink line-art. The organiser picks the family and the template in the Console ("Look").
 *
 * Templates: upcoming (three circles + sparkle), join (arrow + globe), agenda ({ and # blocks),
 * community (people + //), celebrate (// + star + arcs), photo (their image in a notched frame).
 *
 * Decorative only: the art is aria-hidden, and the event's facts always appear as text next to it.
 * `children` sit on top, top-left (kind and status chips).
 */

export type EventLook = { colour: EventColour; banner: EventBanner; emoji: string; imageUrl: string | null };

const FAMILY: Record<EventColour, { core: string; ht: string; pastel: string; tone: string }> = {
  blue: { core: "#4285f4", ht: "#57caff", pastel: "#c3ecf6", tone: "tone-blue" },
  green: { core: "#34a853", ht: "#5cdb6d", pastel: "#ccf6c5", tone: "tone-green" },
  yellow: { core: "#f9ab00", ht: "#ffd427", pastel: "#ffe7a5", tone: "tone-yellow" },
  red: { core: "#ea4335", ht: "#ff7daf", pastel: "#f8d8d8", tone: "tone-red" },
};

/** An event's stored theme (events.theme, any shape) as a look, with defaults for older rows. */
export function toLook(theme: unknown): EventLook {
  const t = resolveTheme(theme);
  return { colour: t.colour, banner: t.banner, emoji: t.emoji, imageUrl: t.bannerImageUrl };
}

/** The look's colour role as a tone utility (tone-blue etc.), so the card around the cover can match it. */
export const lookTone = (look: Pick<EventLook, "colour">) => FAMILY[look.colour].tone;

const INK = "#1e1e1e";

/** Glyph shapes ({, #, //) as text in the mono face: filled in the family colour, outlined in ink. */
function Glyph({ x, y, size, fill, children }: { x: number; y: number; size: number; fill: string; children: string }) {
  return (
    <text
      x={x}
      y={y}
      fontSize={size}
      fontWeight={700}
      style={{ fontFamily: "var(--font-mono)" }}
      fill={fill}
      stroke={INK}
      strokeWidth={3}
      strokeLinejoin="round"
      paintOrder="stroke"
      textAnchor="middle"
      dominantBaseline="central"
    >
      {children}
    </text>
  );
}

function Art({ banner, c }: { banner: Exclude<EventBanner, "photo">; c: (typeof FAMILY)[EventColour] }) {
  const line = { fill: "none", stroke: INK, strokeWidth: 3, strokeLinecap: "round", strokeLinejoin: "round" } as const;
  switch (banner) {
    case "upcoming":
      return (
        <>
          <circle cx={150} cy={84} r={38} fill={c.core} stroke={INK} strokeWidth={3} />
          <circle cx={210} cy={84} r={38} fill={c.ht} stroke={INK} strokeWidth={3} />
          <circle cx={270} cy={84} r={38} fill="#fff" stroke={INK} strokeWidth={3} />
          <path d="M296 14v30M281 29h30M286 19l20 20M306 19l-20 20" {...line} />
        </>
      );
    case "join":
      return (
        <>
          <circle cx={92} cy={30} r={12} fill={c.ht} stroke={INK} strokeWidth={3} />
          <path d="M70 84h96M146 62l22 22-22 22" {...line} strokeWidth={6} />
          <ellipse cx={248} cy={76} rx={54} ry={52} fill={c.core} stroke={INK} strokeWidth={3} />
          <ellipse cx={248} cy={76} rx={22} ry={52} {...line} />
          <path d="M196 58h104M196 94h104" {...line} />
        </>
      );
    case "agenda":
      return (
        <>
          <rect x={112} y={22} width={92} height={108} rx={20} fill={c.ht} stroke={INK} strokeWidth={3} />
          <Glyph x={158} y={74} size={84} fill="#fff">{"{"}</Glyph>
          <rect x={218} y={8} width={84} height={84} rx={18} fill={c.core} stroke={INK} strokeWidth={3} />
          <Glyph x={260} y={50} size={64} fill="#fff">#</Glyph>
          <path d="M226 116h60M246 132h40" {...line} />
        </>
      );
    case "community":
      return (
        <>
          <Glyph x={92} y={78} size={92} fill={c.core}>{"//"}</Glyph>
          {[176, 226, 276].map((x, i) => (
            <g key={x}>
              <circle cx={x} cy={58} r={17} fill={i === 1 ? c.ht : "#fff"} stroke={INK} strokeWidth={3} />
              <path d={`M${x - 28} 128a28 28 0 0 1 56 0`} fill={i === 1 ? c.core : "#fff"} stroke={INK} strokeWidth={3} />
            </g>
          ))}
          <path d="M150 28a76 76 0 0 1 152 0" {...line} strokeDasharray="2 9" />
        </>
      );
    case "celebrate":
      return (
        <>
          <Glyph x={96} y={80} size={92} fill={c.core}>{"//"}</Glyph>
          <path d="M210 18c3 30 15 42 45 45-30 3-42 15-45 45-3-30-15-42-45-45 30-3 42-15 45-45Z" fill={c.ht} stroke={INK} strokeWidth={3} strokeLinejoin="round" />
          <path d="M262 126a14 14 0 0 1 28 0a14 14 0 0 1 28 0" {...line} />
          <path d="M248 104a14 14 0 0 1 28 0a14 14 0 0 1 28 0" {...line} />
          <circle cx={292} cy={36} r={10} fill="#fff" stroke={INK} strokeWidth={3} />
        </>
      );
  }
}

export function EventCover({
  look,
  className,
  children,
  label,
}: {
  look: EventLook;
  className?: string;
  children?: ReactNode;
  /** For the photo template: describes the image (the event title is fine). */
  label?: string;
}) {
  const c = FAMILY[look.colour];
  const photo = look.banner === "photo" && look.imageUrl;
  return (
    <div className={cn("relative isolate overflow-hidden", className)} style={{ backgroundColor: c.pastel }}>
      <div aria-hidden="true" className="absolute inset-0 -z-10 bg-dots opacity-70" />
      {photo ? (
        // Plain <img>: organisers paste any https image link, which next/image would need listed host by host.
        // eslint-disable-next-line @next/next/no-img-element
        <img src={look.imageUrl!} alt={label ?? ""} loading="lazy" decoding="async" className="absolute inset-0 -z-10 size-full object-cover" />
      ) : (
        <svg
          aria-hidden="true"
          viewBox="0 0 320 140"
          preserveAspectRatio="xMaxYMid meet"
          className="absolute inset-y-0 right-0 -z-10 h-full w-[78%] max-w-[26rem] py-3 pr-3"
        >
          <Art banner={look.banner === "photo" ? "upcoming" : look.banner} c={c} />
        </svg>
      )}
      {look.emoji && (
        <span aria-hidden="true" className="absolute bottom-3 left-4 grid size-12 place-items-center rounded-full border-2 border-ink bg-white text-2xl leading-none">
          {look.emoji}
        </span>
      )}
      {children && <div className="relative flex flex-wrap items-center gap-2 p-4">{children}</div>}
    </div>
  );
}
