import type { ProjectGithub } from "@gdg/core/db/schema";
import { cn } from "@gdg/ui/ui/cn";

/** Contributor files GitHub found, as ticks. Unknown (no community profile) shows nothing rather than guessing. */
export function HealthChecks({ github, compact = false }: { github: ProjectGithub | null; compact?: boolean }) {
  const c = github?.community;
  if (!c) return null;
  const items: [string, boolean][] = [
    ["README", c.readme],
    ["Contributing guide", c.contributing],
    ["Licence", c.license],
    ["Code of conduct", c.codeOfConduct],
    ...(compact ? [] : ([["Issue template", c.issueTemplate], ["PR template", c.prTemplate]] as [string, boolean][])),
  ];
  return (
    <ul className={cn("flex flex-wrap gap-1.5", compact ? "text-xs" : "text-sm")} aria-label="Contributor files">
      {items.map(([name, ok]) => (
        <li key={name} className={cn("inline-flex items-center gap-1 rounded-full border-2 px-2 py-0.5", ok ? "border-ink bg-g-green-pastel" : "border-ink/30 text-ink-muted")}>
          <span aria-hidden>{ok ? "✓" : "–"}</span>
          {name}
          <span className="sr-only">{ok ? ": yes" : ": missing"}</span>
        </li>
      ))}
    </ul>
  );
}

export function issueCounts(github: ProjectGithub | null) {
  const list = github?.issues ?? [];
  const picked = list.filter((i) => i.assigned).length;
  return { free: list.length - picked, picked, total: list.length };
}

const LANG_DOT: Record<string, string> = {
  JavaScript: "bg-g-yellow",
  TypeScript: "bg-g-blue",
  Python: "bg-g-blue",
  Dart: "bg-g-blue",
  Go: "bg-g-blue",
  Java: "bg-g-red",
  Kotlin: "bg-g-red",
  HTML: "bg-g-red",
  CSS: "bg-g-green",
  Rust: "bg-g-red",
};

export function Language({ name }: { name: string | null | undefined }) {
  if (!name) return null;
  return (
    <span className="inline-flex items-center gap-1.5 text-sm">
      <span aria-hidden className={cn("size-2.5 rounded-full border border-ink", LANG_DOT[name] ?? "bg-ink-muted")} />
      {name}
    </span>
  );
}
