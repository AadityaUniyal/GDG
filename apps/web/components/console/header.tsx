import type { ReactNode } from "react";

/** Page header for Console screens: mono eyebrow, title, one-line purpose, optional actions. */
export function ConsoleHeader({ eyebrow, title, description, children }: { eyebrow: string; title: ReactNode; description?: string; children?: ReactNode }) {
  return (
    <header className="flex flex-wrap items-end justify-between gap-4 border-b border-ink/10 pb-6">
      <div>
        <p className="font-mono text-[11px] tracking-widest text-ink-muted uppercase">{eyebrow}</p>
        <h1 className="mt-1 text-3xl font-medium">{title}</h1>
        {description && <p className="mt-1 max-w-2xl text-ink-muted">{description}</p>}
      </div>
      {children && <div className="flex flex-wrap gap-2">{children}</div>}
    </header>
  );
}
