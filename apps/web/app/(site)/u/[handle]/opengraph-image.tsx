import { getProfilePage } from "@gdg/core/modules/projects";
import { OG_SIZE, ogCard } from "@/lib/og";

export const alt = "Member profile at GDG on Campus Graphic Era University";
export const size = OG_SIZE;
export const contentType = "image/png";

export default async function Image({ params }: { params: Promise<{ handle: string }> }) {
  const { handle } = await params;
  const p = await getProfilePage(handle.toLowerCase());
  // Only public profiles (web profile switched on) get a card with their details.
  if (!p) return ogCard({ eyebrow: "GDG on Campus GEU", title: "Built by students, here.", tone: "green" });
  const shipped = p.projects.length;
  return ogCard({
    eyebrow: `@${p.handle}`,
    title: p.name,
    lines: [[p.program, shipped ? `${shipped} project${shipped === 1 ? "" : "s"} shipped` : null].filter(Boolean).join(" · ") || "Member of GDG on Campus GEU"],
    chips: p.skills ?? [],
    tone: "green",
  });
}
