import Image from "next/image";
import type { getCurrentTeam } from "@gdg/core/modules/members";

/** Card colourways, cycled per person: core colour for the avatar, pastel for the card. */
export const TONES = [
  { core: "#4285f4", ht: "#57caff", pastel: "bg-g-blue-pastel", tilt: "-rotate-2" },
  { core: "#ea4335", ht: "#ff7daf", pastel: "bg-g-red-pastel", tilt: "rotate-1" },
  { core: "#f9ab00", ht: "#ffd427", pastel: "bg-g-yellow-pastel", tilt: "-rotate-1" },
  { core: "#34a853", ht: "#5cdb6d", pastel: "bg-g-green-pastel", tilt: "rotate-2" },
] as const;

const initials = (name: string) =>
  name
    .split(/\s+/)
    .filter((w) => /^[A-Za-z]/.test(w) && !/^(dr|mr|ms|mrs)\.?$/i.test(w))
    .slice(0, 2)
    .map((w) => w[0]!.toUpperCase())
    .join("");

export type Person = Awaited<ReturnType<typeof getCurrentTeam>>["members"][number];

/** Photo when we have one; otherwise a drawn avatar built from brand shapes. */
export function PersonAvatar({ person, tone, size }: { person: Pick<Person, "name" | "image">; tone: (typeof TONES)[number]; size: number }) {
  if (person.image) {
    return (
      <Image
        src={person.image}
        alt=""
        width={size}
        height={size}
        unoptimized
        className="rounded-full border-2 border-ink object-cover"
        style={{ width: size, height: size, background: tone.ht }}
      />
    );
  }
  return (
    <svg aria-hidden="true" viewBox="0 0 120 120" width={size} height={size} className="overflow-visible">
      <circle cx="60" cy="60" r="58" fill={tone.ht} stroke="#1e1e1e" strokeWidth="2.5" />
      <path d="M2 60a58 58 0 0 0 116 0Z" fill={tone.core} stroke="#1e1e1e" strokeWidth="2.5" />
      <circle cx="98" cy="22" r="10" fill="#fff" stroke="#1e1e1e" strokeWidth="2.5" />
      <text
        x="60"
        y="74"
        textAnchor="middle"
        fontSize="44"
        fontWeight="700"
        fill="#fff"
        stroke="#1e1e1e"
        strokeWidth="2.5"
        paintOrder="stroke"
        style={{ fontFamily: "var(--font-google-sans), 'Google Sans', sans-serif" }}
      >
        {initials(person.name)}
      </text>
    </svg>
  );
}

