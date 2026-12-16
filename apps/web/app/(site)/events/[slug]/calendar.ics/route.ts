import { getEvent } from "@gdg/core/modules/events";
import { icsFile } from "@/lib/calendar";

/** /events/<slug>/calendar.ics: the event as a calendar file for Apple Calendar, Outlook and others. */
export async function GET(_req: Request, { params }: RouteContext<"/events/[slug]/calendar.ics">) {
  const { slug } = await params;
  const event = await getEvent(slug);
  if (!event || event.status === "draft") return new Response("Not found", { status: 404 });
  return new Response(icsFile(event, new Date()), {
    headers: {
      "Content-Type": "text/calendar; charset=utf-8",
      "Content-Disposition": `attachment; filename="${event.slug}.ics"`,
      "Cache-Control": "public, max-age=300",
    },
  });
}
