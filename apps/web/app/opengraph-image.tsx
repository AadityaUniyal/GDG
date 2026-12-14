import { OG_SIZE, ogCard } from "@/lib/og";

export const alt = "GDG on Campus Graphic Era University: Build. Learn. Ship together.";
export const size = OG_SIZE;
export const contentType = "image/png";

export default function Image() {
  return ogCard({
    eyebrow: "Google Developer Groups on Campus",
    title: "Build. Learn. Ship together.",
    lines: ["The student developer community at Graphic Era University, Dehradun."],
    chips: ["Workshops", "Study jams", "Hackathons"],
    tone: "blue",
  });
}
