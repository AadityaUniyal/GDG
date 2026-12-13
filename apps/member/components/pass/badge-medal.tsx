import type { Badge, BadgeTone } from "@gdg/core/modules/progress";
import { cn } from "@gdg/ui/ui/cn";
import { Icon } from "../icons";

const FILL: Record<BadgeTone, { body: string; ring: string; text: string }> = {
  blue: { body: "#57caff", ring: "#4285f4", text: "#1e1e1e" },
  green: { body: "#5cdb6d", ring: "#34a853", text: "#1e1e1e" },
  yellow: { body: "#ffd427", ring: "#f9ab00", text: "#1e1e1e" },
  red: { body: "#ff7daf", ring: "#ea4335", text: "#1e1e1e" },
};

/** Two-letter glyph from the badge name: "First Commit" → "FC". */
const glyph = (name: string) =>
  name
    .split(/[\s-]+/)
    .slice(0, 2)
    .map((w) => w[0])
    .join("")
    .toUpperCase();

/**
 * A badge as a hexagonal medal. Earned: full colour with a slow shine. Locked: outlined, with a
 * progress arc around it, so "almost there" is visible at a glance.
 */
export function BadgeMedal({ badge, size = 88, className }: { badge: Badge; size?: number; className?: string }) {
  const f = FILL[badge.tone];
  const hex = "M50 4 90 27v46L50 96 10 73V27z";
  const r = 47;
  const c = 2 * Math.PI * r;
  return (
    <span className={cn("relative inline-block", badge.earned && "badge-earned", className)} style={{ width: size, height: size }}>
      <svg viewBox="0 0 100 100" width={size} height={size} aria-hidden="true" className="overflow-visible">
        {!badge.earned && badge.progress > 0 && (
          <circle cx="50" cy="50" r={r} fill="none" stroke={f.ring} strokeWidth="5" strokeLinecap="round" strokeDasharray={c} strokeDashoffset={c * (1 - badge.progress)} transform="rotate(-90 50 50)" />
        )}
        <path d={hex} fill={badge.earned ? f.body : "#ffffff"} stroke="#1e1e1e" strokeWidth="4" strokeLinejoin="round" transform="translate(50 50) scale(.82) translate(-50 -50)" />
        {badge.earned && <path d="M30 30 44 22" stroke="#fff" strokeOpacity=".7" strokeWidth="5" strokeLinecap="round" transform="translate(50 50) scale(.82) translate(-50 -50)" />}
        <text x="50" y="58" textAnchor="middle" fontSize="24" fontWeight="600" fontFamily="var(--font-google-sans), system-ui" fill={badge.earned ? f.text : "#9a9a9a"}>
          {glyph(badge.name)}
        </text>
      </svg>
      {!badge.earned && size >= 64 && (
        <span className="absolute right-0 bottom-0 grid size-7 place-items-center rounded-full border-2 border-ink bg-white">
          <Icon name="lock" size={14} />
        </span>
      )}
    </span>
  );
}
