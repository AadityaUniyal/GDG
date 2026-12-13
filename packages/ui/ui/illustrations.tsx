/**
 * Line motifs in the style of the brand guide (outlined globe, dots, slashes, sparkle).
 * Decorative only: always aria-hidden. Stroke uses currentColor so they inherit text colour.
 */
type P = { className?: string; size?: number };

export function GlobeMotif({ className, size = 96 }: P) {
  return (
    <svg aria-hidden="true" viewBox="0 0 100 100" width={size} height={size} className={className} fill="none" stroke="currentColor" strokeWidth={2.5}>
      <ellipse cx="50" cy="50" rx="46" ry="42" />
      <ellipse cx="50" cy="50" rx="20" ry="42" />
      <path d="M8 36h84M8 64h84" />
    </svg>
  );
}

export function DotsMotif({ className, colors = ["#57caff", "#57caff", "#57caff"] }: { className?: string; colors?: string[] }) {
  return (
    <svg aria-hidden="true" viewBox="0 0 120 36" width={120} height={36} className={className}>
      {colors.map((c, i) => (
        <circle key={i} cx={18 + i * 42} cy="18" r="15" fill={c} stroke="#1e1e1e" strokeWidth={2.5} />
      ))}
    </svg>
  );
}

export function SlashesMotif({ className, color = "#4285f4" }: { className?: string; color?: string }) {
  return (
    <svg aria-hidden="true" viewBox="0 0 80 60" width={80} height={60} className={className}>
      <path d="M22 2h14L18 58H4z M52 2h14L48 58H34z" fill={color} stroke="#1e1e1e" strokeWidth={2} />
    </svg>
  );
}

export function SparkleMotif({ className, size = 48 }: P) {
  return (
    <svg aria-hidden="true" viewBox="0 0 48 48" width={size} height={size} className={className} stroke="currentColor" strokeWidth={2.5}>
      <path d="M24 2v44M2 24h44M8.5 8.5l31 31M39.5 8.5l-31 31" />
    </svg>
  );
}

/** Four-point star with soft concave sides, filled. */
export function StarMotif({ className, size = 56, color = "#ffd427" }: P & { color?: string }) {
  return (
    <svg aria-hidden="true" viewBox="0 0 60 60" width={size} height={size} className={className}>
      <path d="M30 2C32 20 40 28 58 30 40 32 32 40 30 58 28 40 20 32 2 30 20 28 28 20 30 2Z" fill={color} stroke="#1e1e1e" strokeWidth={2.5} strokeLinejoin="round" />
    </svg>
  );
}

/** Code brackets `</>`, the developer mark. */
export function BracketsMotif({ className, size = 72 }: P) {
  return (
    <svg aria-hidden="true" viewBox="0 0 72 48" width={size} height={(size * 2) / 3} className={className} fill="none" stroke="currentColor" strokeWidth={5} strokeLinecap="round" strokeLinejoin="round">
      <path d="M20 8 4 24l16 16M52 8l16 16-16 16M42 4 30 44" />
    </svg>
  );
}

/** Wavy line. */
export function SquiggleMotif({ className, color = "#34a853", width = 140 }: { className?: string; color?: string; width?: number }) {
  return (
    <svg aria-hidden="true" viewBox="0 0 140 24" width={width} height={(width * 24) / 140} className={className} fill="none" stroke={color} strokeWidth={5} strokeLinecap="round">
      <path d="M4 12c11-12 22-12 33 0s22 12 33 0 22-12 33 0 22 12 33 0" />
    </svg>
  );
}

/** Half disc, flat edge down. */
export function HalfDiscMotif({ className, color = "#ea4335", size = 72 }: P & { color?: string }) {
  return (
    <svg aria-hidden="true" viewBox="0 0 72 38" width={size} height={(size * 38) / 72} className={className}>
      <path d="M3 36a33 33 0 0 1 66 0Z" fill={color} stroke="#1e1e1e" strokeWidth={2.5} strokeLinejoin="round" />
    </svg>
  );
}

/** Line icons for the programme tiles (24px grid, stroke inherits colour). */
const ICONS = {
  workshop: "M3 5h18v11H3zM8 20h8M12 16v4M7 9l2 2-2 2M12 13h4",
  studyJam: "M4 4h6a2 2 0 0 1 2 2v14a2 2 0 0 0-2-2H4zM20 4h-6a2 2 0 0 0-2 2v14a2 2 0 0 1 2-2h6z",
  hackathon: "M13 2 4 14h7l-1 8 9-12h-7z",
  devfest: "M4 21V4M4 4h13l-3 4 3 4H4",
  google: "M12 3a9 9 0 1 0 8.6 11.6H12v-3.4h9",
  ticket: "M3 8a2 2 0 0 0 0 4v0a2 2 0 0 1 0 4v2h18v-2a2 2 0 0 1 0-4v0a2 2 0 0 0 0-4V6H3zM14 6v12",
  qr: "M4 4h6v6H4zM14 4h6v6h-6zM4 14h6v6H4zM14 14h2v2h-2zM18 18h2v2h-2zM18 14h2M14 20h2",
  arrow: "M5 12h14M13 6l6 6-6 6",
} as const;

export function LineIcon({ name, size = 28, className }: { name: keyof typeof ICONS; size?: number; className?: string }) {
  return (
    <svg aria-hidden="true" viewBox="0 0 24 24" width={size} height={size} className={className} fill="none" stroke="currentColor" strokeWidth={2} strokeLinecap="round" strokeLinejoin="round">
      <path d={ICONS[name]} />
    </svg>
  );
}
