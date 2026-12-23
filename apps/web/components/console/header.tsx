import type { ReactNode } from "react";

/**
 * Page header for Console screens: the eyebrow as a sticker chip in the section colour, a large title, a one-line
 * purpose and optional actions. It sits on the section's pastel band (tone.tsx), so it needs no rule underneath.
 */
export function ConsoleHeader({ eyebrow, title, description, children }: { eyebrow: string; title: ReactNode; description?: string; children?: ReactNode }) {
  return (
    <header className="flex flex-wrap items-end justify-between gap-4 pb-6">
      <div>
        <p className="inline-flex items-center gap-2 rounded-full border-2 border-ink bg-white px-3 py-0.5 font-mono text-[11px] tracking-widest uppercase shadow-[2px_2px_0_var(--color-ink)]">
          <span aria-hidden="true" className="size-2 rounded-full border border-ink bg-[var(--tone)]" />
          {eyebrow}
        </p>
        <h1 className="mt-3 text-3xl font-medium tracking-tight sm:text-4xl">{title}</h1>
        {description && <p className="mt-1.5 max-w-2xl text-ink-muted">{description}</p>}
      </div>
      {children && <div className="flex flex-wrap gap-2">{children}</div>}
    </header>
  );
}
