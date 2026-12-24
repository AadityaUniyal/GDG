import Link from "next/link";
import { resolveFeatures, resolveTheme } from "@gdg/core/db/schema";
import { cn } from "@gdg/ui/ui/cn";
import { db } from "@gdg/core/lib/db";
import { getAdminEvent } from "@gdg/core/modules/events";
import { DaysSection } from "./sections/days";
import { NewsSection } from "./sections/news";
import { PointsSection } from "./sections/points";
import { ProjectsSection } from "./sections/projects";
import { ReviewSection } from "./sections/review";
import { SessionsSection } from "./sections/sessions";
import { SetupSection } from "./sections/setup";
import { TasksSection } from "./sections/tasks";

export const HUB_SECTIONS = [
  { key: "setup", label: "Set-up & team", edit: true },
  { key: "days", label: "Day banners", edit: true },
  { key: "sessions", label: "Sessions & links", edit: true },
  { key: "projects", label: "Projects", edit: true },
  { key: "tasks", label: "Tasks", edit: true },
  { key: "review", label: "Review", edit: false },
  { key: "points", label: "Points", edit: false },
  { key: "news", label: "Announcements", edit: true },
] as const;
export type HubSectionKey = (typeof HUB_SECTIONS)[number]["key"];

export type HubEvent = NonNullable<Awaited<ReturnType<typeof getAdminEvent>>>;

/**
 * Everything an organiser manages for one event's hub. Rendered by the Console (/admin/events/[id]/hub) and by the
 * hub's own Organise page; `basePath` is where the section links point. Mentors (canEdit false) only get Review and
 * Points. Server actions re-check permission themselves.
 */
export async function HubManager({
  eventId,
  section,
  basePath,
  canEdit,
  status,
}: {
  eventId: string;
  section: string | undefined;
  basePath: string;
  canEdit: boolean;
  status?: string;
}) {
  const event = await getAdminEvent(db, eventId);
  if (!event) return <p>That event no longer exists.</p>;
  const features = resolveFeatures(event.features);
  const sections = HUB_SECTIONS.filter((s) => canEdit || !s.edit);
  const active = sections.find((s) => s.key === section)?.key ?? sections[0].key;

  return (
    <div className="grid gap-6 lg:grid-cols-[13rem_1fr]">
      <nav aria-label="Hub sections" className="flex gap-2 overflow-x-auto pb-1 lg:flex-col lg:overflow-visible">
        {sections.map((s) => (
          <Link
            key={s.key}
            href={`${basePath}?s=${s.key}`}
            aria-current={s.key === active ? "page" : undefined}
            className={cn(
              "shrink-0 rounded-full border-2 px-4 py-1.5 text-sm font-medium whitespace-nowrap transition-colors lg:rounded-xl",
              s.key === active ? "border-ink bg-ink text-white" : "border-transparent hover:border-ink hover:bg-off-white",
            )}
          >
            {s.label}
          </Link>
        ))}
      </nav>
      <div className="min-w-0">
        {!features.hub && (
          <p className="mb-5 rounded-xl border-2 border-ink bg-g-yellow-pastel p-3 text-sm">
            <strong>The hub is switched off for this event.</strong> You can fill it in now; participants only see it once
            {canEdit ? (
              <>
                {" "}you switch it on under{" "}
                <Link href={`${basePath}?s=setup#hub-settings`} className="font-medium underline underline-offset-4">Set-up › Hub settings</Link>.
              </>
            ) : (
              " an organiser switches it on."
            )}
          </p>
        )}
        {active === "setup" && <SetupSection event={event} features={features} theme={resolveTheme(event.theme)} basePath={basePath} />}
        {active === "days" && <DaysSection event={event} />}
        {active === "sessions" && <SessionsSection event={event} canEdit={canEdit} />}
        {active === "projects" && <ProjectsSection event={event} enabled={features.projects} />}
        {active === "tasks" && <TasksSection event={event} enabled={features.challenges} />}
        {active === "review" && <ReviewSection event={event} status={status} basePath={basePath} />}
        {active === "points" && <PointsSection event={event} features={features} canEdit={canEdit} />}
        {active === "news" && <NewsSection event={event} enabled={features.announcements} />}
      </div>
    </div>
  );
}
