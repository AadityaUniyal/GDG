/**
 * Pixel, the ZERO2PR mascot: flat and ink-outlined, drawn for the ZERO2PR posts (no Google or GitHub marks on the
 * character). Static poses until the hand-drawn Figma moods arrive; `mood` changes the face only for now.
 * Illustration colours are part of the character, so they are fixed here rather than taken from the theme.
 */
import type { PixelMood } from "@gdg/core/db/schema";

const INK = "#1e1e1e";
const GREEN = "#34a853";
const MINT = "#5cdb6d";
const PASTEL = "#ccf6c5";
const CREAM = "#fffdf6";

function Face({ mood }: { mood: PixelMood }) {
  const stroke = { fill: "none", stroke: PASTEL, strokeLinecap: "round" as const };
  if (mood === "sleepy") {
    return (
      <g>
        <path d="M166 194 Q182 206 198 194" {...stroke} strokeWidth={8} />
        <path d="M226 194 Q242 206 258 194" {...stroke} strokeWidth={8} />
        <path d="M204 226 h16" {...stroke} strokeWidth={6} />
      </g>
    );
  }
  if (mood === "celebrate" || mood === "pr-opened") {
    return (
      <g>
        <path d="M166 198 Q182 178 198 198" {...stroke} strokeWidth={8} />
        <path d="M226 198 Q242 178 258 198" {...stroke} strokeWidth={8} />
        <path d="M192 220 Q212 246 232 220 Z" fill={PASTEL} />
      </g>
    );
  }
  if (mood === "ci-failed" || mood === "stuck") {
    return (
      <g>
        <ellipse cx="182" cy="194" rx="13" ry="18" fill={PASTEL} />
        <ellipse cx="242" cy="194" rx="13" ry="18" fill={PASTEL} />
        <path d="M198 232 Q212 222 228 232" {...stroke} strokeWidth={6} />
      </g>
    );
  }
  // happy, reading, listening, typing, climbing: the post's face (one eye open, one smiling).
  return (
    <g>
      <ellipse cx="182" cy="192" rx="15" ry="22" fill={PASTEL} />
      <path d="M226 194 Q242 176 258 194" {...stroke} strokeWidth={8} />
      <path d="M198 224 Q212 236 228 224" {...stroke} strokeWidth={6} />
    </g>
  );
}

function Head({ mood }: { mood: PixelMood }) {
  return (
    <g>
      <path d="M78 178 Q84 30 210 26 Q336 30 342 178" fill="none" stroke={INK} strokeWidth={24} strokeLinecap="round" />
      <path d="M86 172 Q94 44 210 40 Q326 44 334 172" fill="none" stroke={MINT} strokeWidth={7} strokeLinecap="round" />
      <circle cx="210" cy="172" r="134" fill={GREEN} stroke={INK} strokeWidth={8} />
      <path d="M120 96 Q160 52 214 50" fill="none" stroke={MINT} strokeWidth={10} strokeLinecap="round" opacity={0.9} />
      <ellipse cx="212" cy="190" rx="104" ry="90" fill={MINT} stroke={INK} strokeWidth={7} />
      <ellipse cx="212" cy="192" rx="86" ry="72" fill={INK} />
      <ellipse cx="176" cy="160" rx="26" ry="10" fill="#fff" opacity={0.18} transform="rotate(-20 176 160)" />
      <Face mood={mood} />
      <circle cx="76" cy="190" r="46" fill={INK} />
      <circle cx="76" cy="190" r="31" fill={CREAM} />
      <circle cx="76" cy="190" r="15" fill={GREEN} />
      <circle cx="344" cy="190" r="46" fill={INK} />
      <circle cx="344" cy="190" r="31" fill={CREAM} />
      <circle cx="344" cy="190" r="15" fill={GREEN} />
    </g>
  );
}

/** "head" is the round badge; "sit" is Pixel sitting behind a sticker-covered laptop (the post pose). */
export function Pixel({
  mood = "happy",
  pose = "sit",
  size = 160,
  title,
  className,
}: {
  mood?: PixelMood;
  pose?: "head" | "sit";
  size?: number;
  title?: string;
  className?: string;
}) {
  const viewBox = pose === "head" ? "20 20 380 310" : "0 20 420 450";
  return (
    <svg viewBox={viewBox} width={size} height={size} role={title ? "img" : undefined} aria-hidden={title ? undefined : true} data-mood={mood} className={className}>
      {title ? <title>{title}</title> : null}
      {pose === "sit" ? (
        <g>
          <ellipse cx="210" cy="452" rx="178" ry="16" fill={INK} opacity={0.14} />
          <rect x="44" y="360" width="176" height="74" rx="37" fill="#2c2c2c" stroke={INK} strokeWidth={7} />
          <rect x="200" y="360" width="176" height="74" rx="37" fill="#2c2c2c" stroke={INK} strokeWidth={7} />
          <ellipse cx="56" cy="404" rx="44" ry="38" fill={CREAM} stroke={INK} strokeWidth={7} />
          <path d="M30 392 h40 M30 410 h40" stroke={GREEN} strokeWidth={6} strokeLinecap="round" />
          <ellipse cx="364" cy="404" rx="44" ry="38" fill={CREAM} stroke={INK} strokeWidth={7} />
          <path d="M350 392 h40 M350 410 h40" stroke={GREEN} strokeWidth={6} strokeLinecap="round" />
          <path d="M104 262 Q96 372 120 392 H300 Q324 372 316 262 Q210 226 104 262Z" fill={GREEN} stroke={INK} strokeWidth={8} strokeLinejoin="round" />
          <path d="M188 280 l-6 40 M234 280 l6 40" stroke={CREAM} strokeWidth={7} strokeLinecap="round" />
          <Head mood={mood} />
          {/* Laptop seen from the back, covered in stickers. */}
          <rect x="112" y="300" width="196" height="122" rx="14" fill={INK} stroke={INK} strokeWidth={6} />
          <rect x="92" y="414" width="236" height="20" rx="8" fill="#3a3a3a" stroke={INK} strokeWidth={6} />
          <circle cx="168" cy="352" r="22" fill={GREEN} />
          <path d="M157 352 l8 8 l15 -16" fill="none" stroke="#fff" strokeWidth={6} strokeLinecap="round" strokeLinejoin="round" />
          <g transform="rotate(8 235 350)">
            <rect x="204" y="330" width="62" height="40" rx="9" fill="#f9ab00" />
            <text x="235" y="359" textAnchor="middle" fontFamily="var(--font-google-sans-code), monospace" fontWeight={700} fontSize={24} fill={INK}>PR</text>
          </g>
          <g transform="rotate(-6 187 396)">
            <rect x="150" y="384" width="74" height="24" rx="12" fill="#4285f4" />
            <text x="187" y="402" textAnchor="middle" fontFamily="var(--font-google-sans-code), monospace" fontWeight={700} fontSize={16} fill="#fff">&lt;/&gt;</text>
          </g>
          <circle cx="282" cy="398" r="11" fill="#ea4335" />
          <circle cx="110" cy="338" r="25" fill={CREAM} stroke={INK} strokeWidth={7} />
          <circle cx="310" cy="338" r="25" fill={CREAM} stroke={INK} strokeWidth={7} />
        </g>
      ) : (
        <Head mood={mood} />
      )}
    </svg>
  );
}
