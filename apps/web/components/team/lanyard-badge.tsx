import Image from "next/image";
import type { CSSProperties } from "react";
import type { Member, Tone } from "@/lib/team-roster";

export const TONE: Record<Tone, { card: string; strap: string; ht: string; pastel: string; text: string; hex: string }> = {
  blue: { card: "bg-g-blue", strap: "#4285f4", ht: "#57caff", pastel: "bg-g-blue-pastel", text: "text-g-blue-text", hex: "#4285f4" },
  red: { card: "bg-g-red", strap: "#ea4335", ht: "#ff7daf", pastel: "bg-g-red-pastel", text: "text-g-red-text", hex: "#ea4335" },
  yellow: { card: "bg-g-yellow", strap: "#f9ab00", ht: "#ffd427", pastel: "bg-g-yellow-pastel", text: "text-g-yellow-text", hex: "#f9ab00" },
  green: { card: "bg-g-green", strap: "#34a853", ht: "#5cdb6d", pastel: "bg-g-green-pastel", text: "text-g-green-text", hex: "#34a853" },
};

/** Shared gradient for every clip on the page. Render once, before the badges, so ids stay unique. */
export function BadgeDefs() {
  return (
    <svg aria-hidden="true" width="0" height="0" className="absolute">
      <defs>
        <linearGradient id="badge-steel" x1="0" x2="1">
          <stop offset="0" stopColor="#eef1f5" />
          <stop offset="0.5" stopColor="#b9c0c9" />
          <stop offset="1" stopColor="#8e96a1" />
        </linearGradient>
      </defs>
    </svg>
  );
}

/** The metal swivel clip at the end of the lanyard. Decorative. */
function Clip() {
  return (
    <svg aria-hidden="true" viewBox="0 0 40 64" className="relative z-10 -mb-3 h-14 w-9 drop-shadow-[1px_2px_0_rgba(30,30,30,0.35)]">
      <rect x="11" y="2" width="18" height="12" rx="3" fill="url(#badge-steel)" stroke="#1e1e1e" strokeWidth="2" />
      <rect x="16" y="13" width="8" height="9" rx="2" fill="url(#badge-steel)" stroke="#1e1e1e" strokeWidth="2" />
      <path
        d="M20 22c-7 0-11 5-11 12v12c0 7 5 12 11 12s11-5 11-12v-4"
        fill="none"
        stroke="#1e1e1e"
        strokeWidth="7"
        strokeLinecap="round"
      />
      <path
        d="M20 22c-7 0-11 5-11 12v12c0 7 5 12 11 12s11-5 11-12v-4"
        fill="none"
        stroke="url(#badge-steel)"
        strokeWidth="3.5"
        strokeLinecap="round"
      />
      <path d="M27 30l6 9" stroke="#1e1e1e" strokeWidth="2.5" strokeLinecap="round" />
    </svg>
  );
}

/** Drawn stand-in for a frame that's waiting for its person. */
function EmptyFrame() {
  return (
    <div className="badge-empty absolute inset-0 grid place-items-center">
      <svg aria-hidden="true" viewBox="0 0 120 140" className="w-2/3 opacity-90">
        <circle cx="60" cy="46" r="26" fill="white" fillOpacity="0.85" stroke="#1e1e1e" strokeWidth="2.5" />
        <path d="M14 138a46 46 0 0 1 92 0Z" fill="white" fillOpacity="0.85" stroke="#1e1e1e" strokeWidth="2.5" />
        <text x="60" y="56" textAnchor="middle" fontSize="30" fontWeight="700" fill="#1e1e1e" fontFamily="inherit">
          ?
        </text>
      </svg>
    </div>
  );
}

export function LanyardBadge({
  person,
  tone,
  size = "lg",
  strap = 64,
  index = 0,
  priority = false,
  entrance = "scroll",
}: {
  /** Leave out for an empty organizer frame. */
  person?: Member;
  tone: Tone;
  size?: "lg" | "md";
  /** Lanyard length in px, so badges in a row hang at slightly different heights. */
  strap?: number;
  /** Position in its row: staggers the drop and desynchronises the sway. */
  index?: number;
  priority?: boolean;
  /** "load" for badges above the fold, which should arrive on page load rather than on scroll. */
  entrance?: "scroll" | "load";
}) {
  const t = TONE[tone];
  const lg = size === "lg";
  const style = {
    "--stagger": `${Math.min(index, 6) * 7}%`,
    "--sway-d": `${-(index * 1.7) % 6}s`,
    "--sway": `${5.2 + (index % 3) * 0.6}s`,
    "--d": `${250 + index * 160}ms`,
  } as CSSProperties;

  return (
    <figure className={`badge ${entrance === "load" ? "badge-load" : "badge-scroll"} mx-auto flex flex-col items-center ${lg ? "w-[14.5rem] sm:w-[15.5rem]" : "w-[12.5rem]"}`} style={style}>
      <div className="badge-swing flex w-full flex-col items-center">
        {/* Lanyard: two straps meeting at the clip. */}
        <div aria-hidden="true" className="relative flex w-16 justify-center" style={{ height: strap }}>
          <span className="absolute top-0 left-1 h-full w-3 origin-top -rotate-[14deg] rounded-sm border-x-2 border-ink" style={{ background: t.strap }} />
          <span className="absolute top-0 right-1 h-full w-3 origin-top rotate-[14deg] rounded-sm border-x-2 border-ink" style={{ background: t.strap }} />
        </div>
        <Clip />

        <div
          className={`badge-card relative w-full overflow-hidden rounded-[1.6rem] border-2 border-ink ${t.card} px-4 pt-7 pb-4 shadow-hard`}
        >
          <div aria-hidden="true" className="badge-watermark" />
          {/* Slot the clip goes through. */}
          <span aria-hidden="true" className="absolute top-2.5 left-1/2 h-2.5 w-12 -translate-x-1/2 rounded-full border-2 border-ink bg-off-white" />

          <p className="relative mx-auto w-fit max-w-full truncate rounded-full border-2 border-ink bg-white px-3 py-0.5 text-center font-mono text-[11px] tracking-wide text-ink uppercase">
            {person ? person.role : "Organizer"}
          </p>

          <div className="badge-photo relative mt-3 aspect-[3/4] overflow-hidden rounded-[1.1rem] border-[3px] border-white bg-white/25">
            {person?.photo ? (
              <Image
                src={person.photo}
                alt=""
                fill
                priority={priority}
                sizes={lg ? "248px" : "200px"}
                className="object-cover transition-transform duration-500 ease-out"
              />
            ) : (
              <EmptyFrame />
            )}
          </div>

          <figcaption className="relative mt-3 text-center">
            <span
              className={`block rounded-xl border-2 border-ink bg-white px-2 py-1.5 font-bold tracking-wide text-ink uppercase ${lg ? "text-base" : "text-sm"}`}
            >
              {person ? person.name : "To be announced"}
            </span>
            {person?.campus && (
              <span className="mt-1.5 inline-block rounded-full bg-ink px-2.5 py-0.5 font-mono text-[11px] tracking-wide text-white uppercase">
                {person.campus}
              </span>
            )}
          </figcaption>
        </div>
      </div>
    </figure>
  );
}
