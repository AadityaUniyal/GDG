/**
 * Forky, the ZERO2PR mascot (called "Pixel" on the FigJam board "ZERO2PR · Hub elements", sections 02 and 03).
 * Pure SVG with the board's named groups (head, face, ears, prop) so the CSS in forky.css can move each part.
 * Flat, ink-outlined, no Google or GitHub marks. Illustration colours belong to the character, so they are fixed here.
 *
 * Coordinates: the head is centred on (120, 120); eyes sit at x 100 / 140, the mouth near y 140. Props stay inside the
 * viewBox so nothing is clipped when a mood pops its prop in.
 */
import type { PixelMood } from "@gdg/core/db/schema";

export type ForkyMood = PixelMood;
export type ForkyPose = "head" | "crowned" | "peek";

const INK = "#1e1e1e";
const GREEN = "#34a853";
const MINT = "#5cdb6d";
const CREAM = "#fffdf6";
const BLUE = "#4285f4";
const RED = "#ea4335";
const YELLOW = "#ffd427";

const line = { fill: "none", stroke: MINT, strokeLinecap: "round" as const, strokeLinejoin: "round" as const };

/** The face for each mood (board 02, node 3:24). Features are mint on the black screen. */
function Face({ mood }: { mood: ForkyMood }) {
  switch (mood) {
    case "reading":
      return (
        <g>
          <path d="M91 113 Q100 106 109 113 M131 113 Q140 106 149 113" {...line} strokeWidth={5} />
          <circle cx="100" cy="122" r="4.5" fill={MINT} />
          <circle cx="140" cy="122" r="4.5" fill={MINT} />
          <path d="M114 141 h12" {...line} strokeWidth={5} />
        </g>
      );
    case "listening":
      return (
        <g>
          <path d="M91 117 Q100 125 109 117 M131 117 Q140 125 149 117" {...line} strokeWidth={6} />
          <path d="M110 137 Q120 145 130 137" {...line} strokeWidth={5} />
        </g>
      );
    case "typing":
      return (
        <g>
          <path d="M90 112 h20 M130 112 h20" {...line} strokeWidth={6} />
          <circle cx="100" cy="122" r="4.5" fill={MINT} />
          <circle cx="140" cy="122" r="4.5" fill={MINT} />
          <path d="M113 141 h14" {...line} strokeWidth={5} />
        </g>
      );
    case "stuck":
      return (
        <g>
          <path d="M90 108 L110 102" {...line} strokeWidth={5} />
          <circle cx="100" cy="121" r="5" fill={MINT} />
          <ellipse cx="140" cy="119" rx="7" ry="10" fill={MINT} />
          <path d="M113 142 h14" {...line} strokeWidth={5} />
        </g>
      );
    case "ci-failed":
      return (
        <g>
          <path d="M93 112 l14 14 M107 112 l-14 14 M133 112 l14 14 M147 112 l-14 14" {...line} strokeWidth={6} />
          <path d="M106 142 q3.5 -5 7 0 t7 0 t7 0 t7 0" {...line} strokeWidth={4.5} />
        </g>
      );
    case "pr-opened":
      return (
        <g>
          <path d="M91 122 Q100 111 109 122" {...line} strokeWidth={6} />
          <ellipse cx="140" cy="119" rx="7" ry="10" fill={MINT} />
          <path d="M110 137 Q120 145 130 137" {...line} strokeWidth={5} />
        </g>
      );
    case "climbing":
      return (
        <g>
          <path d="M89 107 L109 114 M151 107 L131 114" {...line} strokeWidth={5.5} />
          <circle cx="101" cy="122" r="5" fill={MINT} />
          <circle cx="139" cy="122" r="5" fill={MINT} />
          <path d="M104 134 Q120 154 136 134 Z" fill={MINT} stroke={MINT} strokeWidth={3} strokeLinejoin="round" />
        </g>
      );
    case "celebrate":
      return (
        <g>
          <path d="M91 121 Q100 110 109 121 M131 121 Q140 110 149 121" {...line} strokeWidth={6} />
          <path d="M106 134 Q120 154 134 134 Z" fill={MINT} stroke={MINT} strokeWidth={3} strokeLinejoin="round" />
        </g>
      );
    case "sleepy":
      return (
        <g>
          <path d="M90 115 h20 M130 115 h20" {...line} strokeWidth={4} opacity={0.7} />
          <path d="M92 118 Q100 125 108 118 M132 118 Q140 125 148 118" {...line} strokeWidth={6} />
          <circle cx="120" cy="141" r="3.5" fill={MINT} />
        </g>
      );
    case "happy":
    default:
      return (
        <g>
          <ellipse cx="100" cy="118" rx="7" ry="10" fill={MINT} />
          <path d="M131 121 Q140 110 149 121" {...line} strokeWidth={6} />
          <path d="M110 137 Q120 145 130 137" {...line} strokeWidth={5} />
        </g>
      );
  }
}

/** Blink key pose (board node 3:379): flat eyes, small smile. Shown for 80 ms by the idle loop. */
function BlinkFace() {
  return (
    <g>
      <path d="M90 119 h20 M130 119 h20" {...line} strokeWidth={6} />
      <path d="M110 137 Q120 145 130 137" {...line} strokeWidth={5} />
    </g>
  );
}

/** One prop per mood (board 02). Each sits in its own group so it can pop in with a spring. */
function Prop({ mood }: { mood: ForkyMood }) {
  switch (mood) {
    case "happy":
      return <path d="M196 26 Q199 39 210 42 Q199 45 196 58 Q193 45 182 42 Q193 39 196 26 Z" fill={YELLOW} stroke={INK} strokeWidth={3.5} strokeLinejoin="round" />;
    case "reading":
      return (
        <g>
          <path d="M84 168 Q102 160 120 170 Q138 160 156 168 L156 196 Q138 188 120 198 Q102 188 84 196 Z" fill={INK} />
          <path d="M90 170 Q105 165 117 173 L117 192 Q105 185 90 190 Z M150 170 Q135 165 123 173 L123 192 Q135 185 150 190 Z" fill={CREAM} />
          <path d="M96 176 h14 M96 182 h14 M130 176 h14 M130 182 h14" stroke={INK} strokeWidth={2.5} strokeLinecap="round" />
        </g>
      );
    case "listening":
      return (
        <g className="forky-waves" fill="none" stroke={GREEN} strokeWidth={6} strokeLinecap="round">
          <path d="M8 104 Q-2 122 8 140" />
          <path d="M-4 96 Q-18 122 -4 148" />
          <path d="M232 104 Q242 122 232 140" />
          <path d="M244 96 Q258 122 244 148" />
        </g>
      );
    case "typing":
      return (
        <g className="forky-bubble">
          <rect x="172" y="22" width="52" height="32" rx="10" fill={BLUE} stroke={INK} strokeWidth={3.5} />
          <path d="M188 31 l-7 7 l7 7 M209 31 l7 7 l-7 7 M202 30 l-6 16" fill="none" stroke="#fff" strokeWidth={3.5} strokeLinecap="round" strokeLinejoin="round" />
        </g>
      );
    case "stuck":
      return (
        <g>
          <circle cx="200" cy="40" r="17" fill={YELLOW} stroke={INK} strokeWidth={3.5} />
          <path d="M194 35 Q194 28 200 28 Q207 28 207 34 Q207 39 201 41 L201 45" fill="none" stroke={INK} strokeWidth={4} strokeLinecap="round" />
          <circle cx="201" cy="51" r="2.6" fill={INK} />
        </g>
      );
    case "ci-failed":
      return (
        <g>
          <circle cx="200" cy="40" r="17" fill={RED} stroke={INK} strokeWidth={3.5} />
          <path d="M193 33 l14 14 M207 33 l-14 14" stroke="#fff" strokeWidth={4} strokeLinecap="round" />
          <path className="forky-drop" d="M62 70 Q55 81 55 86 a7 7 0 0 0 14 0 Q69 81 62 70 Z" fill={BLUE} stroke={INK} strokeWidth={2.5} />
        </g>
      );
    case "pr-opened":
      return (
        <g>
          <path d="M184 20 V70" stroke={INK} strokeWidth={5} strokeLinecap="round" />
          <path d="M186 22 H222 L214 33 L222 44 H186 Z" fill={INK} />
          <text x="202" y="39" textAnchor="middle" fontFamily="var(--font-google-sans-code), ui-monospace, monospace" fontWeight={700} fontSize={14} fill={YELLOW}>PR</text>
        </g>
      );
    case "climbing":
      return (
        <g>
          <circle cx="200" cy="40" r="17" fill={GREEN} stroke={INK} strokeWidth={3.5} />
          <path d="M200 50 V31 M192 38 l8 -8 l8 8" fill="none" stroke="#fff" strokeWidth={4} strokeLinecap="round" strokeLinejoin="round" />
        </g>
      );
    case "celebrate":
      return (
        <g>
          <rect x="70" y="22" width="7" height="13" rx="2" fill={YELLOW} stroke={INK} strokeWidth={2} transform="rotate(-20 73 28)" />
          <circle cx="98" cy="16" r="4" fill={BLUE} />
          <path d="M146 12 Q148 20 155 22 Q148 24 146 32 Q144 24 137 22 Q144 20 146 12 Z" fill={YELLOW} stroke={INK} strokeWidth={2} />
          <rect x="166" y="20" width="7" height="13" rx="2" fill={RED} stroke={INK} strokeWidth={2} transform="rotate(18 169 26)" />
          <circle cx="190" cy="40" r="3.5" fill={GREEN} stroke={INK} strokeWidth={1.5} />
        </g>
      );
    case "sleepy":
      return (
        <g className="forky-zs" fontFamily="var(--font-google-sans-code), ui-monospace, monospace" fontWeight={700} fill={INK}>
          <text x="192" y="44" fontSize={22}>Z</text>
          <text x="212" y="26" fontSize={15}>z</text>
        </g>
      );
    default:
      return null;
  }
}

function Crown() {
  return (
    <g className="forky-crown">
      <path d="M92 44 L98 14 L111 32 L120 8 L129 32 L142 14 L148 44 Z" fill={YELLOW} stroke={INK} strokeWidth={4} strokeLinejoin="round" />
      <circle cx="120" cy="30" r="3.5" fill={RED} />
    </g>
  );
}

/** The shared head: ink shell, green cap with a mint highlight, green-ringed face screen, and the ear rings. */
function Head({ mood, blink, crowned }: { mood: ForkyMood; blink: boolean; crowned: boolean }) {
  const face = crowned ? "celebrate" : mood;
  return (
    <g className="forky-head">
      <circle cx="120" cy="114" r="84" fill={INK} />
      {/* The cap sits inside the shell (8 + 72 < 84), so no clip path and no duplicate ids on pages with many Forkys. */}
      <circle cx="120" cy="106" r="72" fill={GREEN} />
      <path d="M66 74 Q86 44 124 40" fill="none" stroke={MINT} strokeWidth={9} strokeLinecap="round" />
      <ellipse cx="120" cy="124" rx="60" ry="49" fill={INK} stroke={GREEN} strokeWidth={8} />
      <ellipse cx="120" cy="124" rx="51" ry="40" fill="none" stroke={MINT} strokeWidth={2} opacity={0.35} />
      <g className="forky-face">
        <Face mood={face} />
      </g>
      {blink && (
        <g className="forky-blink" opacity={0}>
          <BlinkFace />
        </g>
      )}
      <g className="forky-ears">
        <g className="forky-ear">
          <circle cx="38" cy="122" r="21" fill={INK} />
          <circle cx="38" cy="122" r="14" fill={CREAM} />
          <circle cx="38" cy="122" r="7" fill={GREEN} />
          <path d="M38 108 v5" stroke={INK} strokeWidth={2.5} strokeLinecap="round" />
        </g>
        <g className="forky-ear">
          <circle cx="202" cy="122" r="21" fill={INK} />
          <circle cx="202" cy="122" r="14" fill={CREAM} />
          <circle cx="202" cy="122" r="7" fill={GREEN} />
          <path d="M202 108 v5" stroke={INK} strokeWidth={2.5} strokeLinecap="round" />
        </g>
      </g>
      {crowned && <Crown />}
    </g>
  );
}

/** Peek (board nodes 14:259 and 4:171): the top of the head with two round eyes, cropped below the eyes. */
function Peek() {
  return (
    <g className="forky-head">
      <circle cx="120" cy="114" r="84" fill={INK} />
      <circle cx="120" cy="106" r="72" fill={GREEN} />
      <path d="M66 74 Q86 44 124 40" fill="none" stroke={MINT} strokeWidth={9} strokeLinecap="round" />
      <ellipse cx="120" cy="124" rx="60" ry="49" fill={INK} stroke={GREEN} strokeWidth={8} />
      <circle cx="100" cy="116" r="7" fill={MINT} />
      <circle cx="140" cy="116" r="7" fill={MINT} />
      <circle cx="38" cy="122" r="21" fill={INK} />
      <circle cx="38" cy="122" r="14" fill={CREAM} />
      <circle cx="202" cy="122" r="21" fill={INK} />
      <circle cx="202" cy="122" r="14" fill={CREAM} />
    </g>
  );
}

export const FORKY_VIEWBOX: Record<ForkyPose, { box: string; ratio: number }> = {
  head: { box: "-22 0 284 212", ratio: 212 / 284 },
  crowned: { box: "-22 0 284 212", ratio: 212 / 284 },
  peek: { box: "10 26 220 106", ratio: 106 / 220 },
};

/** The drawing alone: no state, no listeners, safe in Server Components. `blink` adds the hidden blink face for idle. */
export function ForkyArt({ mood, pose = "head", blink = false, propKey }: { mood: ForkyMood; pose?: ForkyPose; blink?: boolean; propKey?: string }) {
  if (pose === "peek") return <Peek />;
  return (
    <>
      <g className="forky-body">
        <ellipse className="forky-shadow" cx="120" cy="204" rx="62" ry="6" fill={INK} opacity={0.12} />
        <Head mood={mood} blink={blink} crowned={pose === "crowned"} />
      </g>
      {pose !== "crowned" && (
        <g className="forky-prop" key={propKey ?? mood}>
          <Prop mood={mood} />
        </g>
      )}
    </>
  );
}
