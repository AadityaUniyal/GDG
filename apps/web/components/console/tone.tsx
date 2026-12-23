import type { ReactNode } from "react";
import { ToneArt, type ToneName } from "@gdg/ui/ui/tone-art";

/**
 * Each Console section has one brand colour, the same as its dot in the rail: Pulse blue, Run events red,
 * Community yellow, Governance green. A section's layout wraps its pages in this, which sets the colour as CSS
 * variables (console.css, .console-tone) and paints a pastel dotted band behind the page header, with small ink
 * line-art in the strip above it (small, so it never meets page actions), as the brand guide's slides do.
 * Purely decorative: hidden from screen readers.
 */
export type ConsoleToneName = ToneName;

export function ConsoleTone({ tone, children }: { tone: ConsoleToneName; children: ReactNode }) {
  return (
    <div data-tone={tone} className="console-tone">
      <div aria-hidden="true" className="console-band">
        <ToneArt tone={tone} className="console-band-art hidden md:flex" />
      </div>
      {children}
    </div>
  );
}
