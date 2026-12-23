import type { ReactNode } from "react";
import { cn } from "@gdg/ui/ui/cn";
import { ROLES, type Role } from "@gdg/ui/ui/roles";

/*
 * Small, dependency-free charts for the Console. Every chart here shows ONE series, so it uses
 * one hue (brand blue, 3.6:1 on the surface) and no legend; identity never rests on colour.
 * Each mark is focusable with a tooltip, and every chart has a "Show table" view.
 */

const BLUE = "#4285f4";

/** A rounded max for the y-axis: 7 → 8, 23 → 25, 140 → 150. */
export function niceMax(max: number): number {
  if (max <= 4) return 4;
  const pow = 10 ** Math.floor(Math.log10(max));
  for (const m of [1, 1.5, 2, 2.5, 3, 4, 5, 6, 8, 10]) if (m * pow >= max) return m * pow;
  return 10 * pow;
}

export function ChartCard({ title, subtitle, children, table, action }: { title: string; subtitle?: string; children: ReactNode; table?: ReactNode; action?: ReactNode }) {
  return (
    <section className="console-card rounded-2xl border border-ink/10 bg-white p-5 shadow-[0_1px_0_rgb(0_0_0/0.04)]">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div>
          <h2 className="font-medium">{title}</h2>
          {subtitle && <p className="text-sm text-ink-muted">{subtitle}</p>}
        </div>
        {action}
      </div>
      <div className="mt-5">{children}</div>
      {table && (
        <details className="mt-4 text-sm">
          <summary className="cursor-pointer font-medium text-ink-muted hover:text-ink">Show table</summary>
          <div className="mt-2 overflow-x-auto">{table}</div>
        </details>
      )}
    </section>
  );
}

/** Vertical bars along a category axis (weeks, days). */
export function ColumnChart({
  data,
  label,
  height = 180,
  tickEvery = 1,
  format = (n: number) => String(n),
}: {
  data: { key: string; label: string; value: number; tip?: string }[];
  label: string;
  height?: number;
  tickEvery?: number;
  format?: (n: number) => string;
}) {
  const max = niceMax(Math.max(0, ...data.map((d) => d.value)));
  const ticks = [0, max / 2, max];
  const empty = data.every((d) => d.value === 0);
  return (
    <figure aria-label={label}>
      <div className="relative flex gap-3" style={{ height }}>
        {/* y-axis labels + recessive grid */}
        <div className="flex w-8 flex-col justify-between text-right font-mono text-[10px] text-ink-muted" aria-hidden="true">
          {[...ticks].reverse().map((t) => (
            <span key={t} className="-translate-y-1/2 first:translate-y-0 last:translate-y-0">
              {format(t)}
            </span>
          ))}
        </div>
        <div className="relative flex-1">
          {ticks.map((t) => (
            <div key={t} className="absolute inset-x-0 border-t border-dashed border-ink/10" style={{ bottom: `${(t / max) * 100}%` }} aria-hidden="true" />
          ))}
          <ol className="absolute inset-0 flex items-end gap-[2px]">
            {data.map((d, i) => (
              <li key={d.key} tabIndex={0} className="bar-col group relative flex h-full flex-1 items-end outline-none" aria-label={d.tip ?? `${d.label}: ${format(d.value)}`}>
                <div
                  className="bar-mark bar-grow w-full rounded-t-[4px]"
                  style={{ height: `${(d.value / max) * 100}%`, minHeight: d.value > 0 ? 3 : 0, background: BLUE, animationDelay: `${i * 25}ms` }}
                />
                <span
                  className={cn(
                    "bar-tip absolute z-10 rounded-lg bg-ink px-2 py-1 text-xs font-medium whitespace-nowrap text-white",
                    // Edge bars anchor their tooltip inward so it never pokes past the chart.
                    i < 2 ? "bar-tip-start left-0" : i >= data.length - 2 ? "bar-tip-end right-0" : "left-1/2",
                  )}
                  style={{ bottom: `calc(${(d.value / max) * 100}% + 6px)` }}
                >
                  {d.tip ?? `${d.label} · ${format(d.value)}`}
                </span>
              </li>
            ))}
          </ol>
          {empty && <p className="absolute inset-0 grid place-items-center text-sm text-ink-muted">No data yet</p>}
        </div>
      </div>
      <div className="mt-2 flex gap-[2px] pl-11 font-mono text-[10px] text-ink-muted" aria-hidden="true">
        {data.map((d, i) => (
          <span key={d.key} className="flex-1 truncate text-center">
            {i % tickEvery === 0 || i === data.length - 1 ? d.label : ""}
          </span>
        ))}
      </div>
    </figure>
  );
}

/** Horizontal bars for a ranked list, with the value direct-labelled at the end. */
export function BarList({ data, label, format = (n: number) => String(n) }: { data: { key: string; label: ReactNode; value: number; detail?: string }[]; label: string; format?: (n: number) => string }) {
  const max = Math.max(1, ...data.map((d) => d.value));
  if (data.length === 0) return <p className="text-sm text-ink-muted">No data yet</p>;
  return (
    <ul aria-label={label} className="space-y-3">
      {data.map((d, i) => (
        <li key={d.key}>
          <div className="flex items-baseline justify-between gap-3 text-sm">
            <span className="min-w-0 truncate font-medium">{d.label}</span>
            <span className="shrink-0 font-mono text-xs text-ink-muted">
              {format(d.value)}
              {d.detail && ` · ${d.detail}`}
            </span>
          </div>
          <div className="mt-1 h-2.5 rounded-full bg-ink/[0.06]">
            <div className="hbar-grow h-full rounded-full" style={{ width: `${(d.value / max) * 100}%`, minWidth: d.value > 0 ? 6 : 0, background: BLUE, animationDelay: `${i * 50}ms` }} />
          </div>
        </li>
      ))}
    </ul>
  );
}

/** Big number with an optional trend chip (text + arrow, not colour alone). */
export function Kpi({ label, value, delta, hint, role, className }: { label: string; value: ReactNode; delta?: number | null; hint?: string; role?: Role; className?: string }) {
  return (
    // A filled tile in its Launchpad colour role (white without one), ink outline and a hard shadow, like the site's
    // stat tiles. The label carries the meaning; colour only groups.
    <div
      className={cn(
        "relative overflow-hidden rounded-[var(--radius-tile)] border-2 border-ink p-5 shadow-[4px_4px_0_var(--color-ink)]",
        role ? ROLES[role].pastel : "bg-white",
        className,
      )}
    >
      <p className="flex items-center gap-2 font-mono text-[11px] tracking-wide text-ink uppercase">
        {role && <span aria-hidden="true" className={cn("size-2.5 shrink-0 rounded-[3px] border border-ink", ROLES[role].fill)} />}
        {label}
      </p>
      <p className="mt-2 text-4xl font-bold tracking-tight tabular-nums">{value}</p>
      <div className="mt-1 flex flex-wrap items-center gap-2 text-sm text-ink-muted">
        {delta !== undefined && delta !== null && (
          <span className={cn("rounded-full px-2 py-0.5 text-xs font-medium", delta >= 0 ? "bg-g-green-pastel text-g-green-text" : "bg-g-red-pastel text-g-red-text")}>
            {delta >= 0 ? "▲" : "▼"} {Math.abs(delta)}%
          </span>
        )}
        {hint}
      </div>
    </div>
  );
}

export function DataTable({ head, rows }: { head: string[]; rows: (string | number)[][] }) {
  return (
    <table className="w-full text-left">
      <thead>
        <tr className="border-b border-ink/10 font-mono text-[11px] text-ink-muted uppercase">
          {head.map((h) => (
            <th key={h} className="py-1.5 pr-4 font-normal">
              {h}
            </th>
          ))}
        </tr>
      </thead>
      <tbody>
        {rows.map((r, i) => (
          <tr key={i} className="border-b border-ink/5 last:border-0">
            {r.map((c, j) => (
              <td key={j} className="py-1.5 pr-4 tabular-nums">
                {c}
              </td>
            ))}
          </tr>
        ))}
      </tbody>
    </table>
  );
}
