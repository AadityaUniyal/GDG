import { ViewTransition } from "react";

/**
 * Page transitions for the public site. A template (unlike a layout) remounts on every navigation,
 * so this wrapper's enter/exit animations run each time: the old page lifts and fades out, the new
 * one rises in. The header stays put (it has its own view-transition name), and shared elements
 * such as an event's title morph from card to page (see EventCard). Styles: app/globals.css.
 */
export default function SiteTemplate({ children }: { children: React.ReactNode }) {
  return (
    <ViewTransition enter="page-in" exit="page-out" default="none">
      <div>{children}</div>
    </ViewTransition>
  );
}
