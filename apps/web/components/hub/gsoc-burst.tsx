/**
 * "Road to GSoC prep" starburst (board 14), Home only, git skin only. The disclaimer chip sits right under it and is
 * never hidden on small screens. The wording is the plan's, kept identical everywhere.
 */
export const DISCLAIMER = "Not affiliated with Google or GSoC";

function burst(points = 18, r = 48, inner = 40) {
  return Array.from({ length: points * 2 }, (_, i) => {
    const a = (Math.PI / points) * i;
    const d = i % 2 ? inner : r;
    return `${(50 + d * Math.cos(a)).toFixed(1)},${(50 + d * Math.sin(a)).toFixed(1)}`;
  }).join(" ");
}

export function GsocBurst({ year }: { year: number }) {
  return (
    <figure className="flex flex-col items-center gap-2" aria-label={`Road to GSoC ${year} prep. ${DISCLAIMER}.`}>
      <svg viewBox="0 0 100 100" className="hub-wobble size-36 sm:size-40" aria-hidden>
        <polygon points={burst()} fill="var(--color-g-yellow-ht)" stroke="var(--color-ink)" strokeWidth={2.2} strokeLinejoin="round" />
        <circle cx={50} cy={50} r={31} fill="none" stroke="var(--color-ink)" strokeWidth={1.4} strokeDasharray="3 3" />
        <g transform="rotate(-8 50 50)" fill="var(--color-ink)" textAnchor="middle" fontWeight={900}>
          <text x={50} y={40} fontSize={8.5}>Road to</text>
          <text x={50} y={54} fontSize={13}>GSoC {year}</text>
          <text x={50} y={65} fontSize={7} fontFamily="var(--font-mono, monospace)" fontWeight={700}>
            prep
          </text>
        </g>
      </svg>
      <figcaption className="rounded-full border-2 border-ink bg-white px-3 py-0.5 text-xs font-bold">{DISCLAIMER}</figcaption>
    </figure>
  );
}
