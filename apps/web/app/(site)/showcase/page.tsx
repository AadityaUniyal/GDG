import type { Metadata } from "next";
import { Suspense } from "react";
import { ProjectCard } from "@/components/project-card";
import { getShowcase } from "@gdg/core/modules/projects";
import { AppLink } from "@gdg/ui/ui/button";
import { EmptyState } from "@gdg/ui/ui/empty-state";
import { MonoLabel } from "@gdg/ui/ui/mono-label";

export const metadata: Metadata = {
  title: "Showcase",
  description: "Projects built by members of GDG on Campus Graphic Era University: at hackathons, study jams and on their own.",
};

export default function ShowcasePage() {
  return (
    <>
      <section aria-labelledby="showcase" className="relative overflow-hidden border-b-2 border-ink bg-g-yellow-pastel">
        <div aria-hidden="true" className="absolute inset-0 bg-dots" />
        <div className="relative mx-auto max-w-6xl px-4 py-14 sm:px-6">
          <MonoLabel className="rise-in">{"// what members shipped"}</MonoLabel>
          <h1 id="showcase" className="rise-in mt-3 max-w-3xl text-5xl font-medium tracking-tight text-balance sm:text-6xl" style={{ "--d": "120ms" } as React.CSSProperties}>
            Built by <span className="marker marker-draw" style={{ "--d": "700ms" } as React.CSSProperties}>students</span>, here.
          </h1>
          <p className="rise-in mt-5 max-w-xl text-lg" style={{ "--d": "300ms" } as React.CSSProperties}>
            Hackathon builds, study-jam apps and side projects from chapter members. Members add their own from GDG Pass.
          </p>
          <div className="rise-in mt-6" style={{ "--d": "450ms" } as React.CSSProperties}>
            {/* GDG Pass is a separate app: a plain link, since the client router can't navigate into it. */}
            <AppLink href="/app/projects" variant="pop">
              Add your project
            </AppLink>
          </div>
        </div>
      </section>
      <section aria-labelledby="projects-title" className="mx-auto max-w-6xl px-4 py-14 sm:px-6">
        {/* Keeps the outline h1 → h2 → h3 (each project card is an h3). */}
        <h2 id="projects-title" className="sr-only">Projects</h2>
        <Suspense fallback={<div className="grid gap-6 md:grid-cols-3">{[0, 1, 2].map((i) => <div key={i} className="h-64 skeleton rounded-[var(--radius-card)]" />)}</div>}>
          <Grid />
        </Suspense>
      </section>
    </>
  );
}

async function Grid() {
  const projects = await getShowcase();
  if (projects.length === 0) {
    return (
      <EmptyState title="The first project could be yours" mood="happy">
        Nobody has added a project yet. Built something? Add it from GDG Pass and it shows up here.
      </EmptyState>
    );
  }
  return (
    <ul className="stagger grid gap-6 md:grid-cols-2 lg:grid-cols-3">
      {projects.map((p, i) => (
        <li key={p.id}>
          <ProjectCard project={p} index={i} />
        </li>
      ))}
    </ul>
  );
}
