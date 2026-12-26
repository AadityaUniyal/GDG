import type { BadgeKey } from "@gdg/core/modules/hub";

/**
 * Die-cut sticker art for the hub badges (board section 14). Drawn here, not GitHub Octicons, so they can be printed
 * as real stickers. White die-cut edge, ink outline, one colour each; shapes differ so they read in grayscale.
 */
export const BADGE_COPY: Record<BadgeKey, { name: string; how: string }> = {
  git: { name: "Git linked", how: "Add your GitHub to your profile" },
  first_commit: { name: "First commit", how: "Finish your first quest" },
  reader: { name: "Reader", how: "Get a report task accepted" },
  pr_opened: { name: "PR opened", how: "Get your pull request verified" },
  merged: { name: "Merged", how: "A maintainer merges your PR" },
  checks: { name: "All checks", how: "Attend every session" },
  helper: { name: "Helper", how: "Organisers mark you as a helper" },
  showcase: { name: "Showcase", how: "Present your work in the showcase" },
};

// "Merged" is purple on the board: the one sticker with no points. No brand token is purple, so it lives here.
const MERGED = "#b39dfa";

/** Plain colours for the server-made share card, where CSS variables don't exist. */
const HEX: Record<string, string> = {
  "var(--color-ink)": "#1e1e1e",
  "var(--color-g-blue-ht)": "#57caff",
  "var(--color-g-green-ht)": "#5cdb6d",
  "var(--color-g-yellow-ht)": "#ffd427",
  "var(--color-g-red-ht)": "#ff7daf",
  "var(--color-g-blue-pastel)": "#c3ecf6",
  "var(--color-g-green-pastel)": "#ccf6c5",
  "var(--color-g-yellow-pastel)": "#ffe7a5",
};

type Shape = "circle" | "hex" | "square" | "shield" | "star";
const ART: Record<BadgeKey, { shape: Shape; fill: string }> = {
  git: { shape: "circle", fill: "var(--color-g-blue-ht)" },
  first_commit: { shape: "hex", fill: "var(--color-g-green-ht)" },
  reader: { shape: "square", fill: "var(--color-g-blue-pastel)" },
  pr_opened: { shape: "shield", fill: "var(--color-g-yellow-ht)" },
  merged: { shape: "star", fill: MERGED },
  checks: { shape: "circle", fill: "var(--color-g-green-pastel)" },
  helper: { shape: "circle", fill: "var(--color-g-red-ht)" },
  showcase: { shape: "hex", fill: "var(--color-g-yellow-pastel)" },
};

function star(r: number, inner: number) {
  return Array.from({ length: 10 }, (_, i) => {
    const a = (Math.PI / 5) * i - Math.PI / 2;
    const d = i % 2 ? inner : r;
    return `${(50 + d * Math.cos(a)).toFixed(1)},${(50 + d * Math.sin(a)).toFixed(1)}`;
  }).join(" ");
}

function ShapeEl({ shape, ...p }: { shape: Shape; fill: string; stroke: string; strokeWidth: number }) {
  switch (shape) {
    case "circle":
      return <circle cx={50} cy={50} r={44} {...p} />;
    case "hex":
      return <polygon points="50,5 89,27.5 89,72.5 50,95 11,72.5 11,27.5" strokeLinejoin="round" {...p} />;
    case "square":
      return <rect x={9} y={9} width={82} height={82} rx={14} {...p} />;
    case "shield":
      return <path d="M50 5 L88 17 V47 C88 71 71 87 50 95 C29 87 12 71 12 47 V17 Z" strokeLinejoin="round" {...p} />;
    case "star":
      return <polygon points={star(47, 22)} strokeLinejoin="round" {...p} />;
  }
}

function Icon({ k, checks, c }: { k: BadgeKey; checks?: string; c: (v: string) => string }) {
  const ink = { fill: "none", stroke: c("var(--color-ink)"), strokeWidth: 6, strokeLinecap: "round", strokeLinejoin: "round" } as const;
  switch (k) {
    case "git":
      return (
        <g {...ink}>
          <path d="M44 56 l12 -12" />
          <path d="M40 48 l-6 6 a8.5 8.5 0 0 0 12 12 l6 -6" />
          <path d="M60 52 l6 -6 a8.5 8.5 0 0 0 -12 -12 l-6 6" />
        </g>
      );
    case "first_commit":
      return (
        <g {...ink}>
          <path d="M24 50 H39 M61 50 H76" />
          <circle cx={50} cy={50} r={11} fill="white" />
        </g>
      );
    case "reader":
      return (
        <g {...ink} strokeWidth={5}>
          <path d="M50 36 C44 32 34 31 27 33 V67 C34 65 44 66 50 70 C56 66 66 65 73 67 V33 C66 31 56 32 50 36 Z" fill="white" />
          <path d="M50 36 V70" />
        </g>
      );
    case "pr_opened":
      return (
        <g {...ink} strokeWidth={5}>
          <circle cx={38} cy={34} r={5.5} />
          <circle cx={38} cy={68} r={5.5} />
          <circle cx={63} cy={68} r={5.5} />
          <path d="M38 40 V62 M63 62 V44 a6 6 0 0 0 -6 -6 H48" />
          <path d="M53 32 l-6 6 l6 6" />
        </g>
      );
    case "merged":
      return (
        <g {...ink} strokeWidth={4.5}>
          <circle cx={42} cy={37} r={4.5} fill="white" />
          <circle cx={42} cy={64} r={4.5} fill="white" />
          <circle cx={60} cy={52} r={4.5} fill="white" />
          <path d="M42 42 V59 M42 44 C44 50 50 52 55 52" />
        </g>
      );
    case "checks":
      // No text when there is nothing to count (and on the share card, which can't draw SVG text): a bigger tick.
      return checks ? (
        <g>
          <text x={50} y={43} textAnchor="middle" fontFamily="var(--font-mono, monospace)" fontWeight={800} fontSize={17} fill={c("var(--color-ink)")}>
            {checks}
          </text>
          <path d="M37 56 l9 9 l17 -17" {...ink} />
        </g>
      ) : (
        <path d="M33 51 l12 12 l22 -24" {...ink} strokeWidth={8} />
      );
    case "helper":
      return <path d="M50 70 C30 57 27 46 31 39 C35 32 45 32 50 40 C55 32 65 32 69 39 C73 46 70 57 50 70 Z" {...ink} strokeWidth={5} fill="white" />;
    case "showcase":
      return (
        <g {...ink} strokeWidth={5}>
          <rect x={28} y={33} width={44} height={30} rx={5} fill="white" />
          <path d="M40 70 H60" />
          <path d="M46 42 V54 L56 48 Z" fill={c("var(--color-ink)")} strokeWidth={3} />
        </g>
      );
  }
}

/** One sticker. `checks` is the "6/6" text on the attendance sticker; `plain` swaps CSS variables for colours. */
export function Sticker({
  k,
  size = 72,
  checks,
  className,
  title,
  plain,
}: {
  k: BadgeKey;
  size?: number;
  checks?: string;
  className?: string;
  title?: string;
  plain?: boolean;
}) {
  const { shape, fill } = ART[k];
  const c = (v: string) => (plain ? (HEX[v] ?? v) : v);
  return (
    <svg viewBox="0 0 100 100" width={size} height={size} className={className} role={title ? "img" : undefined} aria-hidden={title ? undefined : true} aria-label={title}>
      {/* Die-cut white edge with the ink line outside it, then the coloured face. */}
      {/* Called as functions so the tree holds only plain SVG tags: the share card's renderer accepts nothing else. */}
      {ShapeEl({ shape, fill: "white", stroke: c("var(--color-ink)"), strokeWidth: 3 })}
      <g transform="translate(50 50) scale(0.84) translate(-50 -50)">
        {ShapeEl({ shape, fill: c(fill), stroke: c("var(--color-ink)"), strokeWidth: 3.5 })}
        {Icon({ k, checks, c })}
      </g>
    </svg>
  );
}

/** A badge not earned yet: dashed grey outline with "?". Never hidden; the label says how to earn it. */
export function LockedSticker({ size = 72, className }: { size?: number; className?: string }) {
  return (
    <svg viewBox="0 0 100 100" width={size} height={size} className={className} aria-hidden>
      <polygon
        points="50,8 86,29 86,71 50,92 14,71 14,29"
        fill="var(--color-off-white)"
        stroke="var(--color-ink-muted)"
        strokeWidth={3}
        strokeDasharray="7 6"
        strokeLinejoin="round"
      />
      <text x={50} y={61} textAnchor="middle" fontFamily="var(--font-mono, monospace)" fontWeight={800} fontSize={28} fill="var(--color-ink-muted)">
        ?
      </text>
    </svg>
  );
}

/** The slight angle a sticker landed at, from −14° to 14°. Fixed per person and badge, so it never reshuffles. */
export function stickerAngle(userId: string, key: string) {
  let h = 2166136261;
  for (const c of `${userId}:${key}`) h = Math.imul(h ^ c.charCodeAt(0), 16777619);
  return ((h >>> 0) % 29) - 14;
}
