import { formatEventDate } from "@gdg/core/lib/format";
import { getEvent } from "@gdg/core/modules/events";
import { kindLabel } from "@gdg/ui/ui/kind-chip";
import { OG_SIZE, ogCard, type PASTEL } from "@/lib/og";

export const alt = "Event at GDG on Campus Graphic Era University";
export const size = OG_SIZE;
export const contentType = "image/png";

const TONE: Record<string, keyof typeof PASTEL> = { workshop: "blue", study_jam: "green", hackathon: "red", devfest: "yellow" };

export default async function Image({ params }: { params: Promise<{ slug: string }> }) {
  const { slug } = await params;
  const event = await getEvent(slug);
  if (!event) return ogCard({ eyebrow: "GDG on Campus GEU", title: "Events", tone: "blue" });
  const where = event.isOnline ? "Online" : (event.venue ?? "Venue to be announced");
  return ogCard({
    eyebrow: kindLabel(event.kind),
    title: event.title,
    lines: [formatEventDate(event.startsAt, event.endsAt, event.timezone), where],
    chips: [...(event.level ? [event.level[0].toUpperCase() + event.level.slice(1)] : []), ...event.topics].slice(0, 4),
    tone: TONE[event.kind] ?? "blue",
  });
}
