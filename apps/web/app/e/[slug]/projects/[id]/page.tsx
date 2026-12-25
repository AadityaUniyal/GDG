import Link from "next/link";
import { notFound } from "next/navigation";
import { Suspense } from "react";
import { db } from "@gdg/core/lib/db";
import { getProject, listTasksForParticipant } from "@gdg/core/modules/hub";
import { cn } from "@gdg/ui/ui/cn";
import { CopyButton } from "@/components/pass/copy-button";
import { HealthChecks, issueCounts, Language } from "@/components/hub/project-bits";
import { relative } from "@/lib/hub-format";
import { requireHubPart } from "@/lib/hub";

export default function ProjectPage(props: PageProps<"/e/[slug]/projects/[id]">) {
  return (
    <Suspense fallback={<div aria-busy="true" className="skeleton h-96 rounded-[var(--radius-card)]" />}>
      <Project params={props.params} searchParams={props.searchParams} />
    </Suspense>
  );
}

const TABS = [
  ["overview", "Overview"],
  ["start", "Start here"],
  ["issues", "Issues"],
] as const;

async function Project({ params, searchParams }: Pick<PageProps<"/e/[slug]/projects/[id]">, "params" | "searchParams">) {
  const [{ slug, id }, sp] = await Promise.all([params, searchParams]);
  const { event, user } = await requireHubPart(slug, "projects");
  if (!/^[0-9a-f-]{36}$/i.test(id)) notFound();
  const p = await getProject(db, event.id, id);
  if (!p || p.hidden) notFound();
  const tab = TABS.some(([k]) => k === sp.tab) ? (sp.tab as (typeof TABS)[number][0]) : "overview";
  const g = p.github;
  const counts = issueCounts(g);
  const now = new Date();
  const tasks = (await listTasksForParticipant(db, event.id, user.id, now)).filter((t) => t.projectId === p.id);
  const name = p.repo.split("/")[1];
  const setup = p.setupMd.split(/\r?\n/).map((l) => l.replace(/^\s*(?:[-*•]|\d+[.)])\s*/, "").trim()).filter(Boolean);

  return (
    <div className="space-y-6">
      <Link href={`/e/${slug}/projects`} className="inline-flex min-h-8 items-center gap-1 text-sm font-medium underline underline-offset-4">
        <span aria-hidden>←</span> All projects
      </Link>
      <section className="rounded-[var(--radius-card)] border-2 border-ink bg-white p-6 shadow-hard sm:p-8">
        <p className="font-mono text-sm text-ink-muted">{p.repo.split("/")[0]}/</p>
        <h2 className="font-mono text-3xl font-bold break-all">{g?.fullName.split("/")[1] ?? name}</h2>
        <p className="mt-3 max-w-3xl leading-relaxed">{g?.description ?? "No description on GitHub."}</p>
        <div className="mt-4 flex flex-wrap items-center gap-3 text-sm">
          <Language name={g?.language} />
          {g && <span>★ {g.stars.toLocaleString("en-IN")}</span>}
          {g?.licenseName && <span>{g.licenseName}</span>}
          {g?.pushedAt && <span className="text-ink-muted">Last commit {relative(new Date(g.pushedAt), now)}</span>}
          {p.difficulty && <span className="rounded-full border-2 border-ink bg-g-blue-pastel px-2 py-0.5">{p.difficulty}</span>}
        </div>
        <div className="mt-5 flex flex-wrap gap-2">
          <a
            href={`https://github.com/${p.repo}`}
            target="_blank"
            rel="noreferrer"
            className="inline-flex min-h-11 items-center gap-2 rounded-full border-2 border-ink bg-ink px-5 font-medium text-white hover:bg-black"
          >
            Open on GitHub <span aria-hidden>↗</span>
          </a>
          <Link href="?tab=start" className="inline-flex min-h-11 items-center rounded-full border-2 border-ink bg-g-green px-5 font-medium shadow-[4px_4px_0_0_var(--color-ink)] hover:-translate-y-0.5">
            How to start
          </Link>
        </div>
      </section>

      <nav aria-label="Project sections" className="flex gap-2 border-b-2 border-ink pb-3">
        {TABS.map(([k, label]) => (
          <Link
            key={k}
            href={`?tab=${k}`}
            aria-current={tab === k ? "page" : undefined}
            className={cn("rounded-full border-2 px-4 py-1.5 text-sm font-medium", tab === k ? "border-ink bg-ink text-white" : "border-transparent hover:border-ink")}
          >
            {label}
            {k === "issues" && counts.total > 0 ? ` (${counts.total})` : ""}
          </Link>
        ))}
      </nav>

      {tab === "overview" && (
        <div className="grid gap-5 lg:grid-cols-[1fr_20rem]">
          <div className="space-y-5">
            {p.notesMd ? (
              <div className="rounded-[var(--radius-tile)] border-2 border-ink bg-g-yellow-pastel/60 p-5">
                <p className="font-mono text-xs uppercase">From the organisers</p>
                <p className="mt-2 leading-relaxed whitespace-pre-line">{p.notesMd}</p>
              </div>
            ) : null}
            <div className="rounded-[var(--radius-tile)] border-2 border-ink bg-white p-5">
              <h3 className="font-medium">Contributor files</h3>
              <p className="mt-1 text-sm text-ink-muted">What GitHub found in the repository. A contributing guide tells you how this project likes changes.</p>
              <div className="mt-3">
                {g?.community ? <HealthChecks github={g} /> : <p className="text-sm text-ink-muted">GitHub doesn&apos;t report these for this repository.</p>}
              </div>
            </div>
            {tasks.length > 0 && (
              <div className="rounded-[var(--radius-tile)] border-2 border-ink bg-g-green-pastel/60 p-5">
                <h3 className="font-medium">Tasks for this project</h3>
                <ul className="mt-2 space-y-1">
                  {tasks.map((t) => (
                    <li key={t.id}>
                      <Link href={`/e/${slug}/tasks/${t.id}`} className="underline underline-offset-4">{t.title}</Link> · {t.points} pts
                    </li>
                  ))}
                </ul>
              </div>
            )}
          </div>
          <aside className="h-fit rounded-[var(--radius-tile)] border-2 border-ink bg-white p-5">
            <h3 className="font-medium">Beginner issues</h3>
            <p className="mt-1 text-sm text-ink-muted">Label: &quot;{p.issueLabel}&quot;</p>
            <dl className="mt-3 grid grid-cols-2 gap-3 text-center">
              <div className="rounded-xl border-2 border-ink bg-g-green-pastel p-3">
                <dt className="font-mono text-xs uppercase">Free</dt>
                <dd className="text-3xl font-medium tabular-nums">{counts.free}</dd>
              </div>
              <div className="rounded-xl border-2 border-ink p-3">
                <dt className="font-mono text-xs uppercase">Someone&apos;s on it</dt>
                <dd className="text-3xl font-medium tabular-nums">{counts.picked}</dd>
              </div>
            </dl>
            <Link href="?tab=issues" className="mt-4 inline-block font-medium underline underline-offset-4">
              See the issues <span aria-hidden>→</span>
            </Link>
          </aside>
        </div>
      )}

      {tab === "start" && (
        <ol className="max-w-3xl space-y-4">
          <Step n={1} title="Fork the repository">
            A fork is your own copy on GitHub, where you can push changes.{" "}
            <a href={`https://github.com/${p.repo}/fork`} target="_blank" rel="noreferrer" className="font-medium underline underline-offset-4">
              Fork {p.repo} ↗
            </a>
          </Step>
          <Step n={2} title="Clone your fork">
            <div className="mt-2 flex flex-wrap items-center gap-2">
              <code className="rounded-lg border-2 border-ink bg-ink px-3 py-2 font-mono text-sm break-all text-white">git clone https://github.com/YOUR-USERNAME/{name}.git</code>
              <CopyButton text={`git clone https://github.com/YOUR-USERNAME/${name}.git`} />
            </div>
            <p className="mt-2 text-sm text-ink-muted">Replace YOUR-USERNAME with your GitHub username.</p>
          </Step>
          <Step n={3} title="Read how they like contributions">
            {g?.community?.contributingUrl ? (
              <a href={g.community.contributingUrl} target="_blank" rel="noreferrer" className="font-medium underline underline-offset-4">
                Open the contributing guide ↗
              </a>
            ) : (
              <>This repo has no contributing guide, so start with its README and look at a few merged pull requests.</>
            )}
          </Step>
          {setup.length > 0 && (
            <Step n={4} title="Organisers' setup notes">
              <ul className="mt-1 list-disc space-y-1 pl-5">
                {setup.map((l, i) => (
                  <li key={i}>{l}</li>
                ))}
              </ul>
            </Step>
          )}
          <Step n={setup.length ? 5 : 4} title="Pick a free issue and ask for it">
            Comment on the issue to ask the maintainers if you can take it, and wait for a reply before you start.{" "}
            <Link href="?tab=issues" className="font-medium underline underline-offset-4">See free issues →</Link>
          </Step>
        </ol>
      )}

      {tab === "issues" && (
        <div>
          {counts.total === 0 ? (
            <p className="rounded-[var(--radius-tile)] border-2 border-dashed border-ink p-6 text-ink-muted">
              No open issues with the label &quot;{p.issueLabel}&quot; right now.{" "}
              <a href={`https://github.com/${p.repo}/issues`} target="_blank" rel="noreferrer" className="underline underline-offset-4">Browse all issues ↗</a>
            </p>
          ) : (
            <ul className="divide-y-2 divide-ink/10 rounded-[var(--radius-tile)] border-2 border-ink bg-white">
              {[...(g?.issues ?? [])]
                .sort((a, b) => Number(a.assigned) - Number(b.assigned))
                .map((i) => (
                  <li key={i.number} className="flex flex-wrap items-start gap-3 p-4">
                    <span className={cn("rounded-full border-2 border-ink px-2.5 py-0.5 font-mono text-xs font-bold uppercase", i.assigned ? "bg-off-white text-ink-muted" : "bg-g-green-pastel")}>
                      {i.assigned ? "Someone's on it" : "Free"}
                    </span>
                    <div className="min-w-0 flex-1">
                      <a href={i.url} target="_blank" rel="noreferrer" className="font-medium underline-offset-4 hover:underline">
                        #{i.number} {i.title}
                      </a>
                      <p className="mt-1 font-mono text-xs text-ink-muted">
                        {i.comments} comment{i.comments === 1 ? "" : "s"} · updated {relative(new Date(i.updatedAt), now)}
                      </p>
                    </div>
                  </li>
                ))}
            </ul>
          )}
          {p.fetchedAt && <p className="mt-3 font-mono text-xs text-ink-muted">From GitHub, checked {relative(p.fetchedAt, now)}.</p>}
        </div>
      )}
    </div>
  );
}

function Step({ n, title, children }: { n: number; title: string; children: React.ReactNode }) {
  return (
    <li className="flex gap-4 rounded-[var(--radius-tile)] border-2 border-ink bg-white p-5">
      <span aria-hidden className="grid size-9 shrink-0 place-items-center rounded-full border-2 border-ink bg-g-green font-mono font-bold">{n}</span>
      <div className="min-w-0">
        <h3 className="font-medium">{title}</h3>
        <div className="mt-1 text-sm leading-relaxed">{children}</div>
      </div>
    </li>
  );
}
