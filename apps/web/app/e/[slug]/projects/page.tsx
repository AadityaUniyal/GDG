import Link from "next/link";
import { after } from "next/server";
import { Suspense } from "react";
import { db } from "@gdg/core/lib/db";
import { listVisibleProjects, PROJECT_STALE_MS, refreshStaleProjects, tasksPerProject } from "@gdg/core/modules/hub";
import { cn } from "@gdg/ui/ui/cn";
import { HealthChecks, issueCounts, Language } from "@/components/hub/project-bits";
import { Pixel } from "@/components/hub/pixel";
import { requireHubPart } from "@/lib/hub";

export default function ProjectsPage(props: PageProps<"/e/[slug]/projects">) {
  return (
    <Suspense fallback={<div aria-busy="true" className="skeleton h-96 rounded-[var(--radius-card)]" />}>
      <Projects params={props.params} searchParams={props.searchParams} />
    </Suspense>
  );
}

const DIFF = { beginner: "bg-g-green-pastel", intermediate: "bg-g-yellow-pastel", advanced: "bg-g-red-pastel" } as const;

async function Projects({ params, searchParams }: Pick<PageProps<"/e/[slug]/projects">, "params" | "searchParams">) {
  const [{ slug }, sp] = await Promise.all([params, searchParams]);
  const { event } = await requireHubPart(slug, "projects");
  const now = new Date();
  const [all, taskCounts] = await Promise.all([listVisibleProjects(db, event.id), tasksPerProject(db, event.id)]);
  // GitHub data older than 6 hours is refreshed after this page is sent, so nobody waits for GitHub.
  if (all.some((p) => !p.fetchedAt || now.getTime() - p.fetchedAt.getTime() > PROJECT_STALE_MS)) {
    after(() => refreshStaleProjects(db, event.id, new Date()).catch((e) => console.error("project refresh failed", e)));
  }

  const lang = typeof sp.lang === "string" ? sp.lang : "";
  const level = typeof sp.level === "string" ? sp.level : "";
  const freeOnly = sp.free === "1";
  const languages = [...new Set(all.map((p) => p.github?.language).filter((l): l is string => Boolean(l)))].sort();
  const shown = all.filter(
    (p) => (!lang || p.github?.language === lang) && (!level || p.difficulty === level) && (!freeOnly || issueCounts(p.github).free > 0),
  );
  const href = (patch: Record<string, string>) => {
    const q = new URLSearchParams({ ...(lang && { lang }), ...(level && { level }), ...(freeOnly && { free: "1" }), ...patch });
    for (const [k, v] of [...q]) if (!v) q.delete(k);
    const s = q.toString();
    return `/e/${slug}/projects${s ? `?${s}` : ""}`;
  };
  const chip = (active: boolean) =>
    cn("rounded-full border-2 border-ink px-3 py-1 text-sm font-medium whitespace-nowrap", active ? "bg-ink text-white" : "bg-white hover:bg-off-white");

  return (
    <div className="space-y-6">
      <div className="rounded-[var(--radius-card)] border-2 border-ink bg-white p-5 shadow-hard md:p-6">
        <h2 className="text-3xl font-bold tracking-tight">Projects</h2>
        <p className="mt-1 max-w-prose text-ink-muted">
          Real open-source repositories picked by the organisers. &quot;Free&quot; issues have nobody assigned on GitHub yet: comment on one to ask for it
          before you start.
        </p>
      </div>
      {all.length > 0 && (
        <nav aria-label="Filter projects" className="flex flex-wrap gap-2">
          <Link href={href({ free: freeOnly ? "" : "1" })} className={chip(freeOnly)} aria-pressed={freeOnly}>
            Has free issues
          </Link>
          {(["beginner", "intermediate", "advanced"] as const).map((l) => (
            <Link key={l} href={href({ level: level === l ? "" : l })} className={chip(level === l)} aria-pressed={level === l}>
              {l[0].toUpperCase() + l.slice(1)}
            </Link>
          ))}
          {languages.map((l) => (
            <Link key={l} href={href({ lang: lang === l ? "" : l })} className={chip(lang === l)} aria-pressed={lang === l}>
              {l}
            </Link>
          ))}
        </nav>
      )}
      {all.length === 0 ? (
        <div className="flex items-center gap-4 rounded-[var(--radius-card)] border-2 border-dashed border-ink bg-white p-6">
          <Pixel mood="sleepy" pose="head" size={52} className="hub-nap shrink-0" />
          <div>
            <p className="font-semibold">No projects yet</p>
            <p className="text-sm text-ink-muted">The organisers haven&apos;t listed projects yet. Check back soon.</p>
          </div>
        </div>
      ) : shown.length === 0 ? (
        <p className="rounded-[var(--radius-tile)] border-2 border-dashed border-ink p-6 text-ink-muted">
          No project matches those filters. <Link href={`/e/${slug}/projects`} className="underline underline-offset-4">Clear them</Link>.
        </p>
      ) : (
        <ul className="stagger grid gap-4 md:grid-cols-2 lg:grid-cols-3">
          {shown.map((p) => {
            const g = p.github;
            const counts = issueCounts(g);
            const [owner, name] = p.repo.split("/");
            return (
              <li key={p.id} className="flex flex-col">
                <span className="w-fit rounded-t-lg border-2 border-b-0 border-ink bg-g-green-pastel px-3 py-1 text-xs font-bold tracking-wide uppercase">Project</span>
                <Link
                  href={`/e/${slug}/projects/${p.id}`}
                  className="hub-lift group flex flex-1 flex-col rounded-tr-[var(--radius-tile)] rounded-b-[var(--radius-tile)] border-2 border-ink bg-white p-5 hover:shadow-hard"
                >
                  <p className="font-mono text-xs text-ink-muted">{owner}/</p>
                  <p className="font-mono text-lg font-bold break-all group-hover:underline">{g?.fullName.split("/")[1] ?? name}</p>
                  <p className="mt-2 line-clamp-3 text-sm leading-relaxed">{g?.description ?? (g ? "No description on GitHub." : "Details are on their way from GitHub.")}</p>
                  <div className="mt-3 flex flex-wrap items-center gap-2">
                    <Language name={g?.language} />
                    {p.difficulty && <span className={cn("rounded-full border-2 border-ink px-2 py-0.5 text-xs", DIFF[p.difficulty as keyof typeof DIFF])}>{p.difficulty}</span>}
                    {p.tags.slice(0, 3).map((t) => (
                      <span key={t} className="rounded-full border-2 border-ink/30 px-2 py-0.5 text-xs">{t}</span>
                    ))}
                  </div>
                  <div className="mt-3">
                    <HealthChecks github={g} compact />
                  </div>
                  <dl className="mt-auto grid grid-cols-3 gap-2 border-t-2 border-dashed border-ink/20 pt-3 text-center">
                    <div>
                      <dt className="font-mono text-[11px] uppercase text-ink-muted">Free</dt>
                      <dd className="text-xl font-medium tabular-nums text-g-green-text">{counts.free}</dd>
                    </div>
                    <div>
                      <dt className="font-mono text-[11px] uppercase text-ink-muted">Picked</dt>
                      <dd className="text-xl font-medium tabular-nums">{counts.picked}</dd>
                    </div>
                    <div>
                      <dt className="font-mono text-[11px] uppercase text-ink-muted">Tasks</dt>
                      <dd className="text-xl font-medium tabular-nums">{taskCounts.get(p.id) ?? 0}</dd>
                    </div>
                  </dl>
                </Link>
              </li>
            );
          })}
        </ul>
      )}
      <p className="font-mono text-xs text-ink-muted">Repository details come from GitHub and refresh every few hours.</p>
    </div>
  );
}
