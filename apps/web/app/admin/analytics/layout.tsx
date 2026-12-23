import type { ReactNode } from "react";
import { ConsoleTone } from "@/components/console/tone";

/** Section colour for every page under /admin/analytics (components/console/tone.tsx). */
export default function Layout({ children }: { children: ReactNode }) {
  return <ConsoleTone tone="blue">{children}</ConsoleTone>;
}
