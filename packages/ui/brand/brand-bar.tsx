/**
 * The four Google colours as a thin stripe. Decorative.
 * `pastel` is used as the track under the fixed scroll-progress bar, which fills it in full colour.
 */
export function BrandBar({ className = "h-1.5", tone = "core" }: { className?: string; tone?: "core" | "pastel" }) {
  const c =
    tone === "core"
      ? ["bg-g-blue", "bg-g-red", "bg-g-yellow", "bg-g-green"]
      : ["bg-g-blue-pastel", "bg-g-red-pastel", "bg-g-yellow-pastel", "bg-g-green-pastel"];
  return (
    <div aria-hidden="true" className={`flex ${className}`}>
      {c.map((bg) => (
        <span key={bg} className={`flex-1 ${bg}`} />
      ))}
    </div>
  );
}
