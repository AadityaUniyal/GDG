import { monthKey } from "@gdg/core/modules/progress";

const MONTH = new Intl.DateTimeFormat("en-IN", { month: "long", timeZone: "Asia/Kolkata" });
const NARROW = new Intl.DateTimeFormat("en-IN", { month: "narrow", timeZone: "Asia/Kolkata" });

/** The last 12 months as tiles: filled when the member checked in to something that month. */
export function StreakStrip({ months, now, size = "md" }: { months: Set<string>; now: Date; size?: "md" | "lg" }) {
  // Count back from the IST month (what computeStreak uses), not the server's local clock: on a UTC server the
  // strip lagged a month behind for the first 5.5 hours of each IST month. Mid-month UTC is the same month in IST.
  const [year, month] = monthKey(now).split("-").map(Number);
  const tiles = Array.from({ length: 12 }, (_, i) => {
    const d = new Date(Date.UTC(year, month - 1 - (11 - i), 15));
    return { key: monthKey(d), label: MONTH.format(d), short: size === "lg" ? MONTH.format(d).slice(0, 3) : NARROW.format(d) };
  });
  const tones = ["bg-g-blue", "bg-g-red", "bg-g-yellow", "bg-g-green"];
  return (
    <ol className="grid grid-cols-12 gap-1" aria-label="Months with a check-in, last 12 months">
      {tiles.map((t, i) => {
        const on = months.has(t.key);
        return (
          <li key={t.key} className="flex flex-col items-center gap-1">
            <span
              className={`block w-full rounded-md border-2 border-ink ${size === "lg" ? "h-10" : "h-6"} ${on ? tones[i % 4] : "bg-white"} ${on ? "streak-tile-on" : ""}`}
              style={{ animationDelay: `${i * 40}ms` }}
            />
            <span className="font-mono text-[10px] text-ink-muted uppercase" aria-hidden="true">
              {t.short}
            </span>
            <span className="sr-only">
              {t.label}: {on ? "attended" : "none"}
            </span>
          </li>
        );
      })}
    </ol>
  );
}
