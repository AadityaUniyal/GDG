import { cn } from "@gdg/ui/ui/cn";

const TINTS = ["bg-g-blue-pastel", "bg-g-green-pastel", "bg-g-yellow-pastel", "bg-g-red-pastel"];

/** Same person, same tint, on every visit: a tiny hash of their id picks one of the four brand pastels. */
function tintFor(id: string) {
  let h = 0;
  for (let i = 0; i < id.length; i++) h = (h * 31 + id.charCodeAt(i)) | 0;
  return TINTS[Math.abs(h) % TINTS.length];
}

export function initials(name: string) {
  const parts = name.trim().split(/\s+/).filter(Boolean);
  if (parts.length === 0) return "?";
  return (parts.length === 1 ? parts[0].slice(0, 2) : parts[0][0] + parts[parts.length - 1][0]).toUpperCase();
}

/** Initials avatar (board 06): no photos, so nobody's picture is shown without asking. Decorative: the name is beside it. */
export function HubAvatar({ id, name, size = "md", className }: { id: string; name: string; size?: "sm" | "md" | "lg"; className?: string }) {
  return (
    <span
      aria-hidden="true"
      className={cn(
        "grid shrink-0 place-items-center rounded-full border-2 border-ink font-bold",
        size === "sm" && "size-8 text-xs",
        size === "md" && "size-11 text-sm",
        size === "lg" && "size-16 text-lg shadow-hard",
        tintFor(id),
        className,
      )}
    >
      {initials(name)}
    </span>
  );
}
