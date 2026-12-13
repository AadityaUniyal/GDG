import type { EventStatus } from "@gdg/core/db/schema";
import { cn } from "@gdg/ui/ui/cn";

const styles: Record<EventStatus, { label: string; className: string }> = {
  draft: { label: "Draft", className: "bg-off-white" },
  published: { label: "Published", className: "bg-g-blue-pastel" },
  registration_open: { label: "● Registration open", className: "bg-g-green-pastel" },
  registration_closed: { label: "Registration closed", className: "bg-g-yellow-pastel" },
  completed: { label: "✓ Completed", className: "bg-white" },
  cancelled: { label: "✕ Cancelled", className: "bg-g-red-pastel" },
};

/** Status shown as text + colour, never colour alone (DESIGN.md §18). */
export function EventStatusBadge({ status, className }: { status: EventStatus; className?: string }) {
  const s = styles[status];
  return (
    <span className={cn("inline-block rounded-full border-2 border-ink px-3 py-0.5 text-sm font-medium whitespace-nowrap", s.className, className)}>
      {s.label}
    </span>
  );
}

export function StatCard({ label, value, hint, tone = "bg-white" }: { label: string; value: string | number; hint?: string; tone?: string }) {
  return (
    <div className={cn("rounded-[var(--radius-tile)] border-2 border-ink p-5", tone)}>
      <p className="font-mono text-xs tracking-wide text-ink-muted uppercase">{label}</p>
      <p className="mt-1 text-3xl font-medium tabular-nums">{value}</p>
      {hint && <p className="mt-1 text-sm text-ink-muted">{hint}</p>}
    </div>
  );
}
