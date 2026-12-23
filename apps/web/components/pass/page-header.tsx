import type { ReactNode } from "react";
import { cn } from "@gdg/ui/ui/cn";
import { Icon, type IconName } from "../icons";

/** Section header: coloured icon tile (matches the rail), mono eyebrow, big title. */
export function PageHeader({ icon, tone, eyebrow, title, children }: { icon: IconName; tone: string; eyebrow: string; title: ReactNode; children?: ReactNode }) {
  return (
    <div className="rise-in flex flex-wrap items-end justify-between gap-4">
      <div className="flex items-center gap-4">
        <span className={cn("grid size-14 shrink-0 place-items-center rounded-2xl border-2 border-ink shadow-hard", tone)}>
          <Icon name={icon} size={26} />
        </span>
        <div>
          <p className="font-mono text-xs text-ink-muted uppercase">{eyebrow}</p>
          <h1 className="text-3xl font-medium sm:text-4xl">{title}</h1>
        </div>
      </div>
      {children}
    </div>
  );
}

export function Panel({ className, children, tone = "bg-white" }: { className?: string; children: ReactNode; tone?: string }) {
  return <section className={cn("rounded-[var(--radius-card)] border-2 border-ink p-5 sm:p-6", tone, className)}>{children}</section>;
}

export function Skeleton({ className }: { className?: string }) {
  return <div aria-hidden="true" className={cn("skeleton rounded-[var(--radius-card)] border-2 border-ink/10", className)} />;
}
