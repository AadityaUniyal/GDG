/**
 * The hub's one icon set (board section 04): 24-px line icons, 2-px round strokes that match the label text next to
 * them. Decorative by default (aria-hidden); the label beside each icon carries the meaning.
 */
import type { SVGProps } from "react";

export type HubIconName =
  | "home"
  | "video"
  | "branch"
  | "folder"
  | "check-square"
  | "chart"
  | "settings"
  | "calendar"
  | "hand"
  | "clock"
  | "pin"
  | "check"
  | "arrow"
  | "external"
  | "more"
  | "play"
  | "alert"
  | "copy"
  | "push";

const PATHS: Record<HubIconName, string> = {
  home: "M3 10.5 12 3l9 7.5M5 9v11h5v-6h4v6h5V9",
  video: "M3 7h12v10H3zM15 10l6-3v10l-6-3",
  branch: "M6 3v12M6 21a2 2 0 1 0 0-4 2 2 0 0 0 0 4ZM18 9a2 2 0 1 0 0-4 2 2 0 0 0 0 4ZM18 9c0 6-12 3-12 8",
  folder: "M3 6h6l2 2h10v11H3z",
  "check-square": "M4 4h16v16H4zM8 12l3 3 5-6",
  chart: "M4 20V10M10 20V4M16 20v-7M22 20H2",
  settings: "M12 15a3 3 0 1 0 0-6 3 3 0 0 0 0 6ZM19 12l2-1-2-4-2 1-2-2V4h-4v2L9 7 7 6 5 10l2 1v2l-2 1 2 4 2-1 2 2v2h4v-2l2-2 2 1 2-4-2-1z",
  calendar: "M4 6h16v14H4zM4 10h16M8 3v4M16 3v4",
  hand: "M8 13V5a1.5 1.5 0 0 1 3 0v6M11 11V4a1.5 1.5 0 0 1 3 0v7M14 11V5.5a1.5 1.5 0 0 1 3 0V14c0 4-3 7-7 7-3 0-5-2-6-4l-2-4a1.5 1.5 0 0 1 2.6-1.5L8 14",
  clock: "M12 21a9 9 0 1 0 0-18 9 9 0 0 0 0 18ZM12 7v5l3 2",
  pin: "M9 3h6l-1 6 4 3v2H6v-2l4-3zM12 14v7",
  check: "M5 12.5 10 17l9-10",
  arrow: "M5 12h14M13 6l6 6-6 6",
  external: "M14 4h6v6M20 4l-9 9M18 14v6H4V6h6",
  more: "M5 12h.01M12 12h.01M19 12h.01",
  play: "M8 5v14l11-7z",
  alert: "M12 3 2 20h20zM12 10v4M12 17h.01",
  copy: "M9 9h11v11H9zM5 15H4V4h11v1",
  push: "M12 19V5M6 11l6-6 6 6",
};

export function HubIcon({ name, size = 18, ...rest }: { name: HubIconName; size?: number } & SVGProps<SVGSVGElement>) {
  return (
    <svg
      aria-hidden
      width={size}
      height={size}
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth={2}
      strokeLinecap="round"
      strokeLinejoin="round"
      {...rest}
    >
      <path d={PATHS[name]} />
    </svg>
  );
}
