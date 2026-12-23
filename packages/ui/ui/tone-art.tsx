import type { ReactNode } from "react";
import { BracketsMotif, DotsMotif, HalfDiscMotif, SquiggleMotif, StarMotif } from "./illustrations";
import { cn } from "./cn";

/**
 * Small line-art for a colour band, as the brand guide's slides do: three dots in the tone's shades plus one
 * motif. Shared by the Console section bands and the GDG Pass page headers. Decorative, hidden from screen readers.
 */
export type ToneName = "blue" | "red" | "yellow" | "green";

const MOTIF: Record<ToneName, ReactNode> = {
  blue: <BracketsMotif size={26} className="text-g-blue" />,
  red: <StarMotif size={22} color="#ea4335" />,
  yellow: <HalfDiscMotif size={24} color="#f9ab00" />,
  green: <SquiggleMotif width={56} color="#34a853" />,
};

const DOTS: Record<ToneName, string[]> = {
  blue: ["#4285f4", "#57caff", "#ffffff"],
  red: ["#ea4335", "#ff7daf", "#ffffff"],
  yellow: ["#f9ab00", "#ffd427", "#ffffff"],
  green: ["#34a853", "#5cdb6d", "#ffffff"],
};

export function ToneArt({ tone, className }: { tone: ToneName; className?: string }) {
  return (
    <div aria-hidden="true" className={cn("items-center gap-2.5", className)}>
      <DotsMotif colors={DOTS[tone]} className="h-[18px] w-auto" />
      {MOTIF[tone]}
    </div>
  );
}

/** The tone named in a class string such as "bg-g-blue-pastel", or null for neutral surfaces. */
export function toneIn(className: string): ToneName | null {
  const m = /g-(blue|red|yellow|green)/.exec(className);
  return m ? (m[1] as ToneName) : null;
}
