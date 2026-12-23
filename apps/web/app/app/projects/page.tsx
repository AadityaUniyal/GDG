import type { Metadata } from "next";
import { Suspense } from "react";
import { db } from "@gdg/core/lib/db";
import { deleteProjectAction, listMyProjects, MAX_PROJECTS_PER_MEMBER, projectEventOptions, saveProjectAction } from "@gdg/core/modules/projects";
import { EmptyState } from "@gdg/ui/ui/empty-state";
import { TabCard } from "@gdg/ui/ui/tab-card";
import { PageHeader, Skeleton } from "@/components/pass/page-header";
import { getMember } from "@/lib/member";
import { emptyProject, ProjectForm } from "./project-form";
import { ProjectList } from "./project-list";

export const metadata: Metadata = { title: "Projects" };

export default function ProjectsPage() {
  return (
    <>
      <PageHeader icon="rocket" tone="bg-g-green-pastel" eyebrow="What you shipped" title="Projects">
        <p className="max-w-md text-sm text-ink-muted">Published projects show in the public showcase and on your public page.</p>
      </PageHeader>
      <Suspense fallback={<Skeleton className="h-64" />}>
        <Projects />
      </Suspense>
    </>
  );
}

async function Projects() {
  const { user, profile } = await getMember();
  const [mine, options] = await Promise.all([listMyProjects(db, user.id), projectEventOptions(db, user.id)]);
  const events = options.map((o) => ({ id: o.id, title: o.title }));
  const items = mine.map((p) => ({
    id: p.id,
    title: p.title,
    summary: p.summary,
    repoUrl: p.repoUrl ?? "",
    demoUrl: p.demoUrl ?? "",
    eventId: p.eventId ?? "",
    eventTitle: p.eventTitle,
    tech: p.tech.join(", "),
    isPublished: p.isPublished,
    hidden: Boolean(p.hiddenAt),
  }));
  const save = Object.fromEntries(mine.map((p) => [p.id, saveProjectAction.bind(null, p.id)]));

  return (
    <div className="mt-6 space-y-6">
      {items.length === 0 ? (
        <EmptyState title="Nothing here yet" mood="happy" className="pass-empty rounded-[var(--radius-card)] border-2 border-dashed border-ink px-6">
          Built something at a hackathon, a study jam or on your own? Add it below. It counts, even if it&apos;s small.
        </EmptyState>
      ) : (
        <ProjectList projects={items} events={events} save={save} remove={deleteProjectAction} />
      )}

      {items.length < MAX_PROJECTS_PER_MEMBER && (
        <TabCard tab="Add a project" role="build">
          <ProjectForm action={saveProjectAction.bind(null, null)} initial={emptyProject} events={events} submitLabel="Add project" />
        </TabCard>
      )}

      {profile?.handle && profile.webProfile ? (
        <p className="text-sm text-ink-muted">
          Your public page:{" "}
          <a href={`/u/${profile.handle}`} className="font-medium underline underline-offset-4">
            /u/{profile.handle}
          </a>
        </p>
      ) : (
        <p className="text-sm text-ink-muted">
          Want a page to share on your CV? Turn on your public page in{" "}
          <a href="/app/profile" className="font-medium underline underline-offset-4">
            Profile
          </a>
          .
        </p>
      )}
    </div>
  );
}
