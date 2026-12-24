/**
 * The hub's name treatment and the "world" behind its header (board sections 01 and 09).
 *
 * Wordmark: the open-source look turns a one-word name built as LETTERS-DIGIT-LETTERS (ZERO2PR) into the board's
 * commit-line mark: the digit becomes a green commit node and the last part a yellow PR sticker. Any other name is
 * set plainly, so no event gets a mark that wasn't designed for it.
 *
 * World: "Commit drift", branch lines sliding slowly sideways at ≤ 8 px/s, one layer, faded out behind the text
 * (a calm zone). Decoration only, hidden from screen readers, still under reduced motion.
 */
import type { CSSProperties } from "react";
import { cn } from "@gdg/ui/ui/cn";

const MARK = /^([A-Z]{2,})(\d)([A-Z]{1,4})$/;

export function HubWordmark({ title, git, className }: { title: string; git: boolean; className?: string }) {
  const m = git ? title.trim().match(MARK) : null;
  if (!m) {
    return <span className={cn("text-3xl leading-[1.05] font-bold tracking-tight text-balance break-words sm:text-[2.6rem]", className)}>{title}</span>;
  }
  const [, head, digit, tail] = m;
  return (
    <span className={cn("inline-flex items-center gap-1.5 text-3xl leading-none font-black tracking-tight sm:gap-2 sm:text-[2.6rem]", className)}>
      <span className="sr-only">{title}</span>
      <span aria-hidden>{head}</span>
      <span aria-hidden className="grid size-[1.15em] place-items-center rounded-full border-[3px] border-ink bg-g-green text-[0.72em] text-white pop-in" style={{ "--d": "120ms" } as CSSProperties}>
        {digit}
      </span>
      <span
        aria-hidden
        className="-rotate-6 rounded-lg border-[3px] border-ink bg-g-yellow px-1.5 py-0.5 text-[0.78em] shadow-[3px_3px_0_0_var(--color-ink)] pop-in"
        style={{ "--d": "260ms" } as CSSProperties}
      >
        {tail}
      </span>
    </span>
  );
}

/** One tile of branch lines; drawn twice side by side so the drift loops without a seam. */
function DriftTile() {
  const stroke = { fill: "none", stroke: "var(--color-ink)", strokeWidth: 2, strokeLinecap: "round" as const };
  return (
    <g>
      <path d="M0 40 H800" {...stroke} />
      <path d="M90 40 C150 40 160 92 220 92 H420 C480 92 490 40 550 40" {...stroke} />
      <path d="M0 140 H300 C360 140 370 96 430 96" {...stroke} strokeDasharray="2 8" />
      <path d="M470 140 H800" {...stroke} />
      <path d="M600 140 C650 140 660 40 720 40" {...stroke} />
      {[
        [40, 40, "white"],
        [220, 92, "white"],
        [330, 92, "var(--color-g-yellow)"],
        [550, 40, "var(--color-g-green)"],
        [160, 140, "white"],
        [520, 140, "white"],
        [720, 40, "white"],
      ].map(([cx, cy, fill], i) => (
        <circle key={i} cx={cx} cy={cy} r={7} fill={fill as string} stroke="var(--color-ink)" strokeWidth={2} />
      ))}
    </g>
  );
}

export function CommitDrift({ className }: { className?: string }) {
  return (
    <div
      aria-hidden
      className={cn("pointer-events-none absolute inset-0 overflow-hidden opacity-[0.22]", className)}
      style={{ maskImage: "linear-gradient(to right, transparent 0%, transparent 50%, #000 85%)", WebkitMaskImage: "linear-gradient(to right, transparent 0%, transparent 50%, #000 85%)" }}
    >
      <svg className="hub-drift absolute top-2 left-0 h-[180px] w-[1600px]" viewBox="0 0 1600 180" preserveAspectRatio="none">
        <DriftTile />
        <g transform="translate(800 0)">
          <DriftTile />
        </g>
      </svg>
    </div>
  );
}
