import type { Metadata } from "next";
import { Suspense } from "react";
import { profileCompleteness, saveProfileAction } from "@gdg/core/modules/members";
import { computeBadges } from "@gdg/core/modules/progress";
import { PageHeader, Skeleton } from "@/components/pass/page-header";
import { getMember, getProgress } from "@/lib/member";
import { ProfileForm } from "./profile-form";
import { SignOutButton } from "@/components/sign-out-button";

export const metadata: Metadata = { title: "Profile & portfolio" };

export default function ProfilePage() {
  return (
    <div className="space-y-8">
      <PageHeader icon="user" tone="bg-g-green-pastel" eyebrow="You, in the chapter" title="Profile & portfolio" />
      <Suspense fallback={<Skeleton className="h-[32rem]" />}>
        <Profile />
      </Suspense>
      {/* Below lg the rail (and its sign-out) is hidden, so phones sign out from here. */}
      <div className="border-t-2 border-ink/10 pt-6 lg:hidden">
        <SignOutButton />
      </div>
    </div>
  );
}

async function Profile() {
  const { user, profile } = await getMember();
  const { now, history, level } = await getProgress(user.id);
  const badges = computeBadges(history, now).filter((b) => b.earned);
  const completeness = profileCompleteness(profile);

  return (
    <>
      <div className="flex flex-wrap items-center gap-4 rounded-[var(--radius-tile)] border-2 border-ink bg-g-yellow-pastel p-4">
        <div className="h-3 min-w-40 flex-1 overflow-hidden rounded-full border-2 border-ink bg-white" role="progressbar" aria-label="Profile completeness" aria-valuemin={0} aria-valuemax={100} aria-valuenow={completeness.percent}>
          <div className="xp-fill h-full bg-g-green" style={{ width: `${completeness.percent}%` }} />
        </div>
        <p className="font-medium">
          {completeness.percent}% complete{completeness.next && <span className="text-ink-muted"> · Next: {completeness.next}</span>}
        </p>
      </div>
      <ProfileForm
        action={saveProfileAction}
        name={user.name}
        levelName={`Lv ${level.level} ${level.name}`}
        badges={badges.map((b) => ({ name: b.name, tone: b.tone }))}
        initial={{
          handle: profile?.handle ?? "",
          program: profile?.program ?? "",
          gradYear: profile?.gradYear ? String(profile.gradYear) : "",
          bio: profile?.bio ?? "",
          githubUrl: profile?.githubUrl ?? "",
          linkedinUrl: profile?.linkedinUrl ?? "",
          websiteUrl: profile?.websiteUrl ?? "",
          isPublic: profile?.isPublic ?? false,
          webProfile: profile?.webProfile ?? false,
          openToTeam: profile?.openToTeam ?? false,
          skills: profile?.skills.join(", ") ?? "",
        }}
      />
    </>
  );
}
