import { Suspense } from "react";
import { HubManager } from "@/components/hub-admin/manager";
import { requireHubPart } from "@/lib/hub";

export default function OrganisePage(props: PageProps<"/e/[slug]/organise">) {
  return (
    <Suspense fallback={<div aria-busy="true" className="skeleton h-96 rounded-[var(--radius-card)]" />}>
      <Organise params={props.params} searchParams={props.searchParams} />
    </Suspense>
  );
}

/**
 * The event team's view: the same management screens as the Console's Hub tab, for organisers and mentors who
 * don't have Console access. Mentors only get Review and Points; every action re-checks permission on the server.
 */
async function Organise({ params, searchParams }: Pick<PageProps<"/e/[slug]/organise">, "params" | "searchParams">) {
  const [{ slug }, sp] = await Promise.all([params, searchParams]);
  const { event, canEdit } = await requireHubPart(slug, "organise");
  return (
    <div>
      <h2 className="mb-5 text-2xl font-medium">Organise</h2>
      <HubManager
        eventId={event.id}
        section={typeof sp.s === "string" ? sp.s : undefined}
        status={typeof sp.status === "string" ? sp.status : undefined}
        basePath={`/e/${slug}/organise`}
        canEdit={canEdit}
      />
    </div>
  );
}
