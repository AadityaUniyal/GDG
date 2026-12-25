import Image from "next/image";
import type { CSSProperties } from "react";
import type { Member, Tone } from "@/lib/team-roster";

/** Per-tone classes and colours. `deep` is the shade used for the solid 3D depth of cards in that tone. */
export const TONE: Record<Tone, { card: string; strap: string; ht: string; pastel: string; text: string; hex: string; deep: string }> = {
  blue: { card: "bg-g-blue", strap: "#4285f4", ht: "#57caff", pastel: "bg-g-blue-pastel", text: "text-g-blue-text", hex: "#4285f4", deep: "#1a5bc4" },
  red: { card: "bg-g-red", strap: "#ea4335", ht: "#ff7daf", pastel: "bg-g-red-pastel", text: "text-g-red-text", hex: "#ea4335", deep: "#b3261e" },
  yellow: { card: "bg-g-yellow", strap: "#f9ab00", ht: "#ffd427", pastel: "bg-g-yellow-pastel", text: "text-g-yellow-text", hex: "#f9ab00", deep: "#c27f00" },
  green: { card: "bg-g-green", strap: "#34a853", ht: "#5cdb6d", pastel: "bg-g-green-pastel", text: "text-g-green-text", hex: "#34a853", deep: "#1e7e3a" },
};

/** Flat vector lobster clasp: ink outline, three flat greys for the shading, no gradients. */
function Clip({ lg }: { lg: boolean }) {
  const claw = "M26 20c-2-2-4-3-6-3-7 0-10 7-10 15s4 15 10 15 10-6 10-15c0-4-1-8-3-11";
  return (
    <svg aria-hidden="true" viewBox="0 0 40 58" className={`relative z-20 ${lg ? "-mb-4 h-[3.9rem] w-[2.7rem]" : "-mb-3.5 h-14 w-10"}`}>
      <rect x="9" y="1" width="22" height="11" rx="3" fill="#dadce0" stroke="#1e1e1e" strokeWidth="2.5" />
      <rect x="11" y="3" width="6" height="7" rx="1.5" fill="#fff" />
      <rect x="17" y="11" width="6" height="7" fill="#9aa0a6" stroke="#1e1e1e" strokeWidth="2" />
      <path d={claw} fill="none" stroke="#1e1e1e" strokeWidth="7" strokeLinecap="round" />
      <path d={claw} fill="none" stroke="#bdc1c6" strokeWidth="3.5" strokeLinecap="round" />
      <path d="M13 30c1-5 3-8 6-9" stroke="#fff" strokeWidth="2" strokeLinecap="round" />
      <path d="M26 20l3 8" stroke="#1e1e1e" strokeWidth="2.5" strokeLinecap="round" />
    </svg>
  );
}

/** Drawn stand-in for a frame that's waiting for its person. */
function EmptyFrame() {
  return (
    <div className="badge-empty absolute inset-0 grid place-items-center">
      <svg aria-hidden="true" viewBox="0 0 120 140" className="w-2/3">
        <circle cx="60" cy="46" r="26" fill="#e8eaed" stroke="#1e1e1e" strokeWidth="2.5" />
        <path d="M14 138a46 46 0 0 1 92 0Z" fill="#e8eaed" stroke="#1e1e1e" strokeWidth="2.5" />
        <text x="60" y="57" textAnchor="middle" fontSize="30" fontWeight="700" fill="#1e1e1e" fontFamily="inherit">
          ?
        </text>
      </svg>
    </div>
  );
}

function plaqueFor(person?: Member) {
  if (!person) return { label: "Organizer", lead: false };
  if (/\blead$/i.test(person.role)) return { label: "★ Team lead", lead: true };
  if (/^mentor$/i.test(person.role)) return { label: "★ Mentor", lead: true };
  if (/^organizer$/i.test(person.role)) return { label: "★ Organizer", lead: true };
  return { label: "Core team", lead: false };
}

export function LanyardBadge({
  person,
  team = "GDG on Campus GEU",
  tone,
  size = "lg",
  strap = 64,
  index = 0,
  priority = false,
  entrance = "scroll",
  beam = true,
}: {
  /** Leave out for an empty organizer frame. */
  person?: Member;
  /** Small line above the name. */
  team?: string;
  tone: Tone;
  size?: "lg" | "md";
  /** Cord length in px, so badges hang at different heights along the beam. */
  strap?: number;
  /** Position in its row: staggers the drop and desynchronises the sway. */
  index?: number;
  priority?: boolean;
  /** "load" for badges above the fold, which should arrive on page load rather than on scroll. */
  entrance?: "scroll" | "load";
  /** Draw this badge's piece of the beam it hangs from. Off where the page draws its own rail. */
  beam?: boolean;
}) {
  const t = TONE[tone];
  const lg = size === "lg";
  const plaque = plaqueFor(person);
  const style = {
    "--stagger": `${Math.min(index, 6) * 7}%`,
    "--sway-d": `${-(index * 1.7) % 6}s`,
    "--sway": `${5.2 + (index % 3) * 0.6}s`,
    "--d": `${250 + index * 160}ms`,
    "--deep": t.deep,
  } as CSSProperties;

  return (
    <div className="relative">
      {/* One riveted section of the squad's beam; neighbouring badges' sections join into a continuous rail. */}
      {beam && <span aria-hidden="true" className="badge-beam absolute inset-x-[-1.2rem] top-0 h-5" />}
      <figure
        className={`badge ${entrance === "load" ? "badge-load" : "badge-scroll"} mx-auto flex flex-col items-center ${lg ? "w-[13rem]" : "w-[11rem]"} ${beam ? "pt-5" : ""}`}
        style={style}
      >
        <div className="badge-swing flex w-full flex-col items-center">
          <span aria-hidden="true" className="w-1 rounded-full bg-ink" style={{ height: strap }} />
          <Clip lg={lg} />

          <div className={`badge-card relative w-full rounded-[1.35rem] border-2 border-ink ${t.card} ${lg ? "px-3.5 pt-7 pb-6" : "px-3 pt-6 pb-5"}`}>
            {/* Slot the clasp goes through. */}
            <span aria-hidden="true" className={`badge-slot absolute left-1/2 -translate-x-1/2 rounded-full bg-ink ${lg ? "top-2.5 h-2.5 w-12" : "top-2 h-2 w-10"}`} />
            <div aria-hidden="true" className="badge-gloss" />

            <div className="relative rounded-[0.9rem] border-2 border-ink bg-white p-2.5 text-ink">
              <div className="badge-photo relative aspect-[4/5] overflow-hidden rounded-[0.6rem] border-2 border-ink bg-off-white">
                {person?.photo ? (
                  <Image
                    src={person.photo}
                    alt=""
                    fill
                    priority={priority}
                    sizes={lg ? "176px" : "148px"}
                    className="object-cover transition-transform duration-500 ease-out"
                  />
                ) : (
                  <EmptyFrame />
                )}
              </div>
              <figcaption className="mt-2.5 pb-1 text-center">
                <span className="block font-mono text-[11px] font-semibold tracking-[0.12em] text-ink-muted uppercase">{team}</span>
                <span className={`mt-0.5 block leading-[1.05] font-bold text-balance ${lg ? "text-[1.3rem]" : "text-lg"}`}>
                  {person ? person.name : "To be announced"}
                </span>
                {person?.campus && (
                  <span className="mt-1.5 inline-block rounded-full border-2 border-ink px-2 font-mono text-[11px] tracking-wide uppercase">
                    {person.campus}
                  </span>
                )}
              </figcaption>
            </div>

            {/* Role plaque, sticking out of the bottom edge. Yellow (celebrate) marks a lead. */}
            <span
              className={`badge-plaque absolute -bottom-4 left-1/2 -translate-x-1/2 rounded-[0.6rem] border-2 border-ink px-3.5 py-1 text-[13px] font-bold tracking-[0.08em] whitespace-nowrap uppercase ${plaque.lead ? "badge-plaque-lead bg-g-yellow text-ink" : "bg-ink text-white"}`}
            >
              {plaque.label}
            </span>
          </div>
          {/* Cast shadow on the floor. */}
          <span aria-hidden="true" className="badge-cast mt-9 h-4 w-4/5 rounded-full" />
        </div>
      </figure>
    </div>
  );
}
