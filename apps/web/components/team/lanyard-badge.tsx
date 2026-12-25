import Image from "next/image";
import type { CSSProperties } from "react";
import type { Member, Tone } from "@/lib/team-roster";

export const TONE: Record<Tone, { card: string; strap: string; ht: string; pastel: string; text: string; hex: string }> = {
  blue: { card: "bg-g-blue", strap: "#4285f4", ht: "#57caff", pastel: "bg-g-blue-pastel", text: "text-g-blue-text", hex: "#4285f4" },
  red: { card: "bg-g-red", strap: "#ea4335", ht: "#ff7daf", pastel: "bg-g-red-pastel", text: "text-g-red-text", hex: "#ea4335" },
  yellow: { card: "bg-g-yellow", strap: "#f9ab00", ht: "#ffd427", pastel: "bg-g-yellow-pastel", text: "text-g-yellow-text", hex: "#f9ab00" },
  green: { card: "bg-g-green", strap: "#34a853", ht: "#5cdb6d", pastel: "bg-g-green-pastel", text: "text-g-green-text", hex: "#34a853" },
};

/** Shared gradients for every clip on the page. Render once, before the badges, so ids stay unique. */
export function BadgeDefs() {
  return (
    <svg aria-hidden="true" width="0" height="0" className="absolute">
      <defs>
        {/* Polished chrome: bright, dark, bright again, like a curved metal surface catching the light. */}
        <linearGradient id="badge-chrome" x1="0" x2="1" y1="0" y2="0.25">
          <stop offset="0" stopColor="#fbfcfd" />
          <stop offset="0.22" stopColor="#c9ced5" />
          <stop offset="0.42" stopColor="#7f8792" />
          <stop offset="0.55" stopColor="#f1f3f6" />
          <stop offset="0.78" stopColor="#a7aeb8" />
          <stop offset="1" stopColor="#68707b" />
        </linearGradient>
        <linearGradient id="badge-chrome-v" x1="0" x2="0" y1="0" y2="1">
          <stop offset="0" stopColor="#f6f7f9" />
          <stop offset="0.5" stopColor="#9aa2ad" />
          <stop offset="1" stopColor="#e4e7eb" />
        </linearGradient>
      </defs>
    </svg>
  );
}

const EDGE = "#4a515b";

/** The chrome lobster clasp: crimp end on the strap, swivel, claw, and a ring that threads through the card's slot. */
function Clip({ lg }: { lg: boolean }) {
  const ring = "M24 70c-6.5 0-10 4.6-10 10.5S17.5 92 24 92s10-5 10-11.5S30.5 70 24 70Z";
  const claw = "M30.5 31.5C28.6 30 26.4 29.4 24 29.4c-8.4 0-13.4 8.6-13.4 20.4 0 11.2 5.6 19.6 13.4 19.6s13.4-8.4 13.4-19.6c0-6.2-1.3-11-3.6-14.6";
  return (
    <svg
      aria-hidden="true"
      viewBox="0 0 48 96"
      className={`badge-clip relative z-20 ${lg ? "-mb-[1.8rem] h-[7.5rem] w-[3.75rem]" : "-mb-[1.5rem] h-24 w-12"}`}
    >
      {/* Ring through the slot: drawn first so the claw sits on top of it. */}
      <path d={ring} fill="none" stroke={EDGE} strokeWidth="5.5" />
      <path d={ring} fill="none" stroke="url(#badge-chrome)" strokeWidth="3.4" />
      {/* Crimp end the strap is folded into. */}
      <rect x="11" y="1" width="26" height="14" rx="3.5" fill="url(#badge-chrome-v)" stroke={EDGE} strokeWidth="1.5" />
      <path d="M15 5.5h18M15 10.5h18" stroke="#ffffff" strokeOpacity="0.7" strokeWidth="1" />
      {/* Neck and swivel. */}
      <rect x="20.5" y="14" width="7" height="6" rx="1.5" fill="url(#badge-chrome)" stroke={EDGE} strokeWidth="1.3" />
      <ellipse cx="24" cy="23.5" rx="6.5" ry="4.2" fill="url(#badge-chrome)" stroke={EDGE} strokeWidth="1.4" />
      {/* Claw, with its spring gate and thumb trigger. */}
      <path d={claw} fill="none" stroke={EDGE} strokeWidth="8.2" strokeLinecap="round" />
      <path d={claw} fill="none" stroke="url(#badge-chrome)" strokeWidth="5.6" strokeLinecap="round" />
      <path d="M13.6 44c.6-6 3.4-10.4 7.4-11.8" fill="none" stroke="#ffffff" strokeOpacity="0.85" strokeWidth="1.4" strokeLinecap="round" />
      <path d="M31 33.5l3.2 9.2" stroke={EDGE} strokeWidth="3.4" strokeLinecap="round" />
      <path d="M31 33.5l3.2 9.2" stroke="url(#badge-chrome-v)" strokeWidth="1.6" strokeLinecap="round" />
      <rect x="36.2" y="38" width="5.2" height="7.5" rx="1.6" fill="url(#badge-chrome-v)" stroke={EDGE} strokeWidth="1.3" />
    </svg>
  );
}

/** Drawn stand-in for a frame that's waiting for its person. */
function EmptyFrame() {
  return (
    <div className="badge-empty absolute inset-0 grid place-items-center">
      <svg aria-hidden="true" viewBox="0 0 120 140" className="w-2/3 opacity-90">
        <circle cx="60" cy="46" r="26" fill="white" fillOpacity="0.85" />
        <path d="M14 138a46 46 0 0 1 92 0Z" fill="white" fillOpacity="0.85" />
        <text x="60" y="57" textAnchor="middle" fontSize="30" fontWeight="700" fill="#1e1e1e" fontFamily="inherit">
          ?
        </text>
      </svg>
    </div>
  );
}

/** "Design lead" → "Lead"; anything else on the core team reads "Core team". */
function titleFor(person?: Member) {
  if (!person) return "Organizer";
  if (/\blead$/i.test(person.role)) return "Lead";
  if (/^mentor$/i.test(person.role)) return "Mentor";
  return "Core team";
}

export function LanyardBadge({
  person,
  team = "GDG GEU",
  tone,
  size = "lg",
  strap = 64,
  index = 0,
  priority = false,
  entrance = "scroll",
}: {
  /** Leave out for an empty organizer frame. */
  person?: Member;
  /** First line printed on the card, and the outlined word down its left edge. */
  team?: string;
  tone: Tone;
  size?: "lg" | "md";
  /** Lanyard length in px, so badges in a row hang at slightly different heights. */
  strap?: number;
  /** Position in its row: staggers the drop, alternates the tilt and desynchronises the sway. */
  index?: number;
  priority?: boolean;
  /** "load" for badges above the fold, which should arrive on page load rather than on scroll. */
  entrance?: "scroll" | "load";
}) {
  const t = TONE[tone];
  const lg = size === "lg";
  // White print passes contrast on blue, red and green only at large bold sizes (all print below is ≥ 19px bold);
  // yellow is too light for white, so it gets ink.
  const ink = tone === "yellow";
  const even = index % 2 === 0;
  const style = {
    "--stagger": `${Math.min(index, 6) * 7}%`,
    "--sway-d": `${-(index * 1.7) % 6}s`,
    "--sway": `${5.2 + (index % 3) * 0.6}s`,
    "--d": `${250 + index * 160}ms`,
    "--tone": t.hex,
    // Alternate the lean so a row of badges looks hung by hand, not stamped.
    "--rz": even ? "-3.5deg" : "3deg",
    "--ry": even ? "8deg" : "-8deg",
  } as CSSProperties;

  return (
    <figure className={`badge ${entrance === "load" ? "badge-load" : "badge-scroll"} mx-auto flex flex-col items-center ${lg ? "w-[15.5rem]" : "w-[12.5rem]"}`} style={style}>
      <div className="badge-swing flex w-full flex-col items-center">
        {/* Lanyard: two woven straps meeting at the clasp. */}
        <div aria-hidden="true" className="relative flex w-16 justify-center" style={{ height: strap }}>
          <span className="badge-strap absolute top-0 left-1.5 h-full w-3.5 origin-top -rotate-[13deg]" />
          <span className="badge-strap absolute top-0 right-1.5 h-full w-3.5 origin-top rotate-[13deg]" />
        </div>

        <div className="badge-stage w-full">
          <div className="badge-3d flex w-full flex-col items-center">
            <Clip lg={lg} />

            <div className={`badge-card relative w-full overflow-hidden rounded-[1.5rem] ${t.card} ${ink ? "text-ink" : "text-white"} ${lg ? "pt-11 pb-5" : "pt-9 pb-4"}`}>
              <div aria-hidden="true" className={`badge-watermark ${ink ? "badge-watermark-ink" : ""}`} />
              {/* Slot the clasp's ring goes through. */}
              <span aria-hidden="true" className={`badge-slot absolute left-1/2 -translate-x-1/2 rounded-full ${lg ? "top-[0.85rem] h-3 w-14" : "top-[0.7rem] h-2.5 w-11"}`} />

              {/* Outlined words down both edges, as printed on the card stock. */}
              <span aria-hidden="true" className={`badge-edge-word badge-edge-left ${ink ? "badge-edge-ink" : ""} ${lg ? "text-[1.35rem]" : "text-[1.1rem]"}`}>
                {team}
              </span>
              <span aria-hidden="true" className={`badge-edge-word badge-edge-right ${ink ? "badge-edge-ink" : ""} ${lg ? "text-[1.35rem]" : "text-[1.1rem]"}`}>
                GDG GEU
              </span>

              <div className={`relative ${lg ? "px-8" : "px-6"}`}>
                <p className="text-center leading-none font-bold uppercase">
                  <span className="block text-[1.2rem] tracking-wide text-balance">{team}</span>
                  <span className={`mt-1 block tracking-tight ${lg ? "text-[1.7rem]" : "text-[1.35rem]"}`}>{titleFor(person)}</span>
                </p>

                <div className={`badge-photo relative aspect-[3/4] overflow-hidden rounded-[0.9rem] border-[3px] border-white bg-white/25 ${lg ? "mt-3.5" : "mt-3"}`}>
                  {person?.photo ? (
                    <Image
                      src={person.photo}
                      alt=""
                      fill
                      priority={priority}
                      sizes={lg ? "192px" : "156px"}
                      className="object-cover transition-transform duration-500 ease-out"
                    />
                  ) : (
                    <EmptyFrame />
                  )}
                </div>

                <figcaption className="mt-3 text-center">
                  <span className="block text-[1.25rem] leading-[1.05] font-bold tracking-wide text-balance uppercase">
                    {person ? person.name : "To be announced"}
                  </span>
                  {person?.campus && (
                    <span className="mt-2 inline-block rounded-full bg-ink px-2.5 py-0.5 font-mono text-[11px] tracking-wide text-white uppercase">
                      {person.campus}
                    </span>
                  )}
                </figcaption>
              </div>
              <div aria-hidden="true" className="badge-sheen" />
            </div>
          </div>
        </div>
      </div>
    </figure>
  );
}
