import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { Suspense } from "react";
import { ProjectCard } from "@/components/project-card";
import { getProfilePage } from "@gdg/core/modules/projects";
import { LineIcon } from "@gdg/ui/ui/illustrations";
import { MonoLabel } from "@gdg/ui/ui/mono-label";

export async function generateMetadata({ params }: PageProps<"/u/[handle]">): Promise<Metadata> {
  const { handle } = await params;
  const p = await getProfilePage(handle.toLowerCase());
  if (!p) return { title: "Profile not found", robots: { index: false } };
  return { title: `${p.name} (@${p.handle})`, description: p.bio ?? `${p.name} on GDG on Campus Graphic Era University`, robots: { index: false } };
}

const SINCE = new Intl.DateTimeFormat("en-IN", { month: "short", year: "numeric", timeZone: "Asia/Kolkata" });
const SHORT = new Intl.DateTimeFormat("en-IN", { day: "numeric", month: "short", year: "numeric", timeZone: "Asia/Kolkata" });

export default function ProfilePage(props: PageProps<"/u/[handle]">) {
  return (
    <Suspense fallback={<div className="mx-auto mt-10 h-64 max-w-6xl skeleton rounded-[var(--radius-card)]" />}>
      <Profile params={props.params} />
    </Suspense>
  );
}

async function Profile({ params }: Pick<PageProps<"/u/[handle]">, "params">) {
  const { handle } = await params;
  const p = await getProfilePage(handle.toLowerCase());
  if (!p) notFound();
  const links = [
    ["GitHub", p.githubUrl],
    ["LinkedIn", p.linkedinUrl],
    ["Website", p.websiteUrl],
  ].filter((l): l is [string, string] => Boolean(l[1]));

  return (
    // A green ("build") dotted backdrop: a member's page is their portfolio.
    <div className="relative bg-g-green-pastel/50">
      <div aria-hidden="true" className="absolute inset-0 bg-dots" />
      <div className="relative mx-auto max-w-6xl px-4 py-10 sm:px-6">
        <section aria-labelledby="name" className="pop-in overflow-hidden rounded-[var(--radius-card)] border-2 border-ink bg-white shadow-hard-lg">
          <div aria-hidden="true" className="h-24 bg-[linear-gradient(90deg,#4285f4_0_25%,#ea4335_25%_50%,#f9ab00_50%_75%,#34a853_75%)]" />
          <div className="grid gap-6 p-6 sm:p-8 md:grid-cols-[1fr_auto]">
            <div>
              <h1 id="name" className="text-4xl font-medium tracking-tight sm:text-5xl">
                {p.name}
              </h1>
              <p className="mt-1 text-ink-muted">
                @{p.handle}
                {p.program && ` · ${p.program}`}
                {p.gradYear && ` · Class of ${p.gradYear}`}
              </p>
              {p.bio && <p className="mt-4 max-w-2xl text-lg whitespace-pre-line">{p.bio}</p>}
              {p.skills.length > 0 && (
                <ul className="mt-5 flex flex-wrap gap-2" aria-label="Skills">
                  {p.skills.map((s) => (
                    <li key={s} className="rounded-full border-2 border-ink bg-g-green-pastel px-3 py-1 text-sm">
                      {s}
                    </li>
                  ))}
                </ul>
              )}
            </div>
            <div className="flex flex-col gap-3 md:items-end">
              <MonoLabel>Member since {SINCE.format(p.memberSince)}</MonoLabel>
              <p className="text-sm">
                <strong className="text-2xl font-bold">{p.attended.length}</strong> events attended
              </p>
              <div className="flex flex-wrap gap-2">
                {links.map(([label, href]) => (
                  <a key={label} href={href} target="_blank" rel="noopener noreferrer me" className="inline-flex items-center gap-1 rounded-full border-2 border-ink px-3 py-1 text-sm font-medium hover:bg-off-white">
                    {label} <LineIcon name="arrow" size={14} />
                    <span className="sr-only">(opens in a new tab)</span>
                  </a>
                ))}
              </div>
            </div>
          </div>
        </section>
  
        {p.projects.length > 0 && (
          <section aria-labelledby="projects" className="mt-12">
            <h2 id="projects" className="reveal-clip text-3xl font-medium tracking-tight">
              Projects
            </h2>
            <ul className="stagger mt-6 grid gap-6 md:grid-cols-2 lg:grid-cols-3">
              {p.projects.map((proj, i) => (
                <li key={proj.id}>
                  <ProjectCard project={proj} index={i} showOwner={false} />
                </li>
              ))}
            </ul>
          </section>
        )}
  
        {p.attended.length > 0 && (
          <section aria-labelledby="attended" className="mt-12">
            <h2 id="attended" className="reveal-clip text-3xl font-medium tracking-tight">
              Events attended
            </h2>
            <ol className="stagger mt-6 grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
              {p.attended.map((e) => (
                <li key={e.slug}>
                  <Link href={`/events/${e.slug}`} className="block rounded-[var(--radius-tile)] border-2 border-ink bg-g-blue-pastel p-4 shadow-hard transition-[translate,box-shadow] hover:-translate-y-0.5 hover:shadow-hard-lg">
                    <span className="block font-medium">{e.title}</span>
                    <span className="font-mono text-xs text-ink-muted">{SHORT.format(e.startsAt)}</span>
                  </Link>
                </li>
              ))}
            </ol>
            <p className="mt-3 text-sm text-ink-muted">Counted from QR check-ins at the door.</p>
          </section>
        )}
      </div>
    </div>
  );
}
