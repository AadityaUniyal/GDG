/** Initials inside a ring that fills with progress through the current level. */
export function LevelRing({ name, image, progress, size = 48, tone = "#4285f4" }: { name: string; image?: string | null; progress: number; size?: number; tone?: string }) {
  const stroke = Math.max(3, Math.round(size / 14));
  const r = (size - stroke) / 2;
  const c = 2 * Math.PI * r;
  const initials = name
    .split(/\s+/)
    .slice(0, 2)
    .map((p) => p[0]?.toUpperCase() ?? "")
    .join("");
  return (
    <span className="relative inline-grid shrink-0 place-items-center" style={{ width: size, height: size }}>
      <svg aria-hidden="true" width={size} height={size} className="absolute inset-0 -rotate-90">
        <circle cx={size / 2} cy={size / 2} r={r} fill="none" stroke="#1e1e1e" strokeOpacity={0.12} strokeWidth={stroke} />
        <circle
          cx={size / 2}
          cy={size / 2}
          r={r}
          fill="none"
          stroke={tone}
          strokeWidth={stroke}
          strokeLinecap="round"
          strokeDasharray={c}
          strokeDashoffset={c * (1 - Math.min(1, Math.max(0, progress)))}
          className="level-ring-arc"
        />
      </svg>
      {image ? (
        // eslint-disable-next-line @next/next/no-img-element -- avatar from the auth provider; tiny and already sized
        <img src={image} alt="" width={size - stroke * 3} height={size - stroke * 3} className="rounded-full" referrerPolicy="no-referrer" />
      ) : (
        <span className="grid place-items-center rounded-full bg-g-yellow-ht font-medium text-ink" style={{ width: size - stroke * 3, height: size - stroke * 3, fontSize: size / 3 }}>
          {initials}
        </span>
      )}
    </span>
  );
}
