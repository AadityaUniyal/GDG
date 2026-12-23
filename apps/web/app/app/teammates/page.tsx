import type { Metadata } from "next";
import Link from "next/link";
import { Suspense } from "react";
import { db } from "@gdg/core/lib/db";
import { listTeammates, teammateSkills } from "@gdg/core/modules/members";
import { EmptyState } from "@gdg/ui/ui/empty-state";
import { PersonAvatar, TONES } from "@gdg/ui/team/person-avatar";
import { cn } from "@gdg/ui/ui/cn";
import { PageHeader, Skeleton } from "@/components/pass/page-header";
import { getMember } from "@/lib/member";

export const metadata: Metadata = { title: "Find teammates" };

export default function TeammatesPage(props: PageProps<"/app/teammates">) {
  return (
    <>
      <PageHeader icon="users" tone="bg-g-blue-pastel" eyebrow="Hackathons & study jams" title="Find teammates">
        <p className="max-w-md text-sm text-ink-muted">Only members who ticked “I&apos;m looking for a hackathon team” in their profile are listed, and only signed-in members can see this page.</p>
      </PageHeader>
      <Suspense fallback={<Skeleton className="mt-6 h-96" />}>
        <Teammates searchParams={props.searchParams} />
      </Suspense>
    </>
  );
}

async function Teammates({ searchParams }: Pick<PageProps<"/app/teammates">, "searchParams">) {
  const sp = await searchParams;
  const skill = typeof sp.skill === "string" ? sp.skill.slice(0, 40) : undefined;
  const { user, profile } = await getMember();
  const [people, skills] = await Promise.all([listTeammates(db, user.id, new Date(), skill), teammateSkills(db)]);

  return (
    <div className="mt-6 space-y-6">
      {!profile?.openToTeam && (
        <p className="rounded-[var(--radius-tile)] border-2 border-ink bg-g-yellow-pastel p-4 text-sm">
          You&apos;re not listed yet. Tick <strong>I&apos;m looking for a hackathon team</strong> and add a few skills in{" "}
          <Link href="/app/profile" className="font-medium underline underline-offset-4">Profile</Link> so others can find you too.
        </p>
      )}

      {skills.length > 0 && (
        <nav aria-label="Filter by skill" className="flex flex-wrap gap-2">
          <Link
            href="/app/teammates"
            aria-current={!skill ? "page" : undefined}
            className={cn("rounded-full border-2 border-ink px-3 py-1 text-sm font-medium", !skill ? "bg-ink text-white" : "bg-white hover:bg-off-white")}
          >
            Everyone
          </Link>
          {skills.map((s) => {
            const active = skill?.toLowerCase() === s;
            return (
              <Link
                key={s}
                href={`/app/teammates?skill=${encodeURIComponent(s)}`}
                aria-current={active ? "page" : undefined}
                className={cn("rounded-full border-2 border-ink px-3 py-1 text-sm font-medium", active ? "bg-ink text-white" : "bg-white hover:bg-off-white")}
              >
                {s}
              </Link>
            );
          })}
        </nav>
      )}

      {people.length === 0 ? (
        <EmptyState title={skill ? `Nobody with “${skill}” yet` : "Nobody listed yet"} className="pass-empty mt-6 rounded-[var(--radius-card)] border-2 border-dashed border-ink px-6">
          {skill ? "Try another skill, or ask around at the next event." : "As members tick “I'm looking for a hackathon team” in their profile, they show up here."}
        </EmptyState>
      ) : (
        <ul className="grid gap-4 md:grid-cols-2">
          {people.map((p, i) => (
            <li key={p.userId} className="flex flex-col rounded-[var(--radius-card)] border-2 border-ink bg-white p-5 shadow-tone">
              <div className="flex items-center gap-4">
                <PersonAvatar person={p} tone={TONES[i % TONES.length]} size={52} />
                <div className="min-w-0">
                  <p className="truncate text-lg font-medium">{p.name}</p>
                  {(p.program || p.gradYear) && (
                    <p className="text-sm text-ink-muted">{[p.program, p.gradYear && `Class of ${p.gradYear}`].filter(Boolean).join(" · ")}</p>
                  )}
                </div>
              </div>
              {p.sharedEvents.length > 0 && (
                <p className="mt-3 rounded-xl bg-g-green-pastel px-3 py-1.5 text-sm">Also going to {p.sharedEvents.join(", ")}</p>
              )}
              {p.bio && <p className="mt-3 line-clamp-3 text-sm text-ink-muted">{p.bio}</p>}
              {p.skills.length > 0 && (
                <ul aria-label="Skills" className="mt-3 flex flex-wrap gap-1.5">
                  {p.skills.map((s) => (
                    <li key={s} className="rounded-full border border-ink/20 px-2 py-0.5 font-mono text-xs">{s}</li>
                  ))}
                </ul>
              )}
              <p className="mt-auto flex flex-wrap gap-4 pt-4 text-sm font-medium">
                {p.githubUrl && (
                  <a href={p.githubUrl} target="_blank" rel="noopener noreferrer nofollow" className="underline underline-offset-4">GitHub</a>
                )}
                {p.linkedinUrl && (
                  <a href={p.linkedinUrl} target="_blank" rel="noopener noreferrer nofollow" className="underline underline-offset-4">LinkedIn</a>
                )}
                {!p.githubUrl && !p.linkedinUrl && <span className="font-normal text-ink-muted">No links shared. Say hi at the event.</span>}
              </p>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}
