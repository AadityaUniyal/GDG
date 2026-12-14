import Link from "next/link";
import type { ShowcaseProject } from "@gdg/core/modules/projects";
import { LineIcon } from "@gdg/ui/ui/illustrations";

const TINTS = ["bg-g-blue-pastel", "bg-g-green-pastel", "bg-g-yellow-pastel", "bg-g-red-pastel"] as const;

/** One project in the showcase. The owner's name links to their page only if they made one public. */
export function ProjectCard({ project: p, index = 0, showOwner = true }: { project: Omit<ShowcaseProject, "ownerHandle"> & { ownerHandle?: string | null }; index?: number; showOwner?: boolean }) {
  return (
    <article className="group flex h-full flex-col overflow-hidden rounded-[var(--radius-card)] border-2 border-ink bg-white transition-[translate,box-shadow] duration-200 hover:-translate-y-1 hover:shadow-hard-lg">
      <div className={`flex items-center justify-between gap-3 border-b-2 border-ink px-5 py-3 ${TINTS[index % TINTS.length]}`}>
        <span className="font-mono text-xs uppercase">{p.eventTitle ? `Built at ${p.eventTitle}` : "Side project"}</span>
        <span aria-hidden="true" className="size-3 rounded-full border-2 border-ink bg-white transition-transform duration-300 group-hover:scale-125" />
      </div>
      <div className="flex flex-1 flex-col p-5">
        <h3 className="text-xl font-medium">{p.title}</h3>
        {showOwner && (
          <p className="mt-0.5 text-sm text-ink-muted">
            by{" "}
            {p.ownerHandle ? (
              <Link href={`/u/${p.ownerHandle}`} className="font-medium text-ink underline-offset-4 hover:underline">
                {p.ownerName}
              </Link>
            ) : (
              p.ownerName
            )}
          </p>
        )}
        <p className="mt-3 flex-1 text-ink-muted">{p.summary}</p>
        {p.tech.length > 0 && (
          <ul className="mt-4 flex flex-wrap gap-1.5" aria-label="Built with">
            {p.tech.map((t) => (
              <li key={t} className="rounded-full border-2 border-ink/15 px-2.5 py-0.5 text-xs">
                {t}
              </li>
            ))}
          </ul>
        )}
        {(p.repoUrl || p.demoUrl) && (
          <div className="mt-4 flex flex-wrap gap-2">
            {p.demoUrl && (
              <a href={p.demoUrl} target="_blank" rel="noopener noreferrer nofollow ugc" className="inline-flex items-center gap-1 rounded-full border-2 border-ink bg-ink px-3 py-1 text-sm font-medium text-white">
                Try it <LineIcon name="arrow" size={14} />
                <span className="sr-only">: {p.title} demo (opens in a new tab)</span>
              </a>
            )}
            {p.repoUrl && (
              <a href={p.repoUrl} target="_blank" rel="noopener noreferrer nofollow ugc" className="inline-flex items-center gap-1 rounded-full border-2 border-ink px-3 py-1 text-sm font-medium">
                Code <LineIcon name="arrow" size={14} />
                <span className="sr-only">: {p.title} source (opens in a new tab)</span>
              </a>
            )}
          </div>
        )}
      </div>
    </article>
  );
}
