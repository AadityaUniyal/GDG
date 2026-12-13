import type { ReactNode } from "react";
import { cn } from "./cn";
import { pastel, type Role } from "./roles";

/**
 * Launchpad's folder-tab card: a coloured tab names what the card is about, the card holds it.
 * The tab colour follows the content's role (see roles.ts). Renders a <section> labelled by the tab.
 */
export function TabCard({
  tab,
  role,
  icon,
  action,
  shadow = true,
  className,
  bodyClassName,
  children,
}: {
  tab: string;
  role?: Role;
  icon?: ReactNode;
  /** Small link or button shown at the card's top right, level with the tab. */
  action?: ReactNode;
  shadow?: boolean;
  className?: string;
  bodyClassName?: string;
  children: ReactNode;
}) {
  return (
    <section aria-label={tab} className={cn("relative flex flex-col pt-8", className)}>
      <div className="absolute inset-x-0 top-0 flex items-start justify-between gap-3 pr-2">
        <span className={cn("ml-5 inline-flex items-center gap-1.5 rounded-t-xl border-2 border-b-0 border-ink px-3 pt-1 pb-2.5 font-mono text-xs tracking-wide uppercase", pastel(role))}>
          {icon}
          {tab}
        </span>
        {action && <div className="pt-0.5 text-sm">{action}</div>}
      </div>
      <div className={cn("relative flex-1 rounded-[var(--radius-tile)] border-2 border-ink bg-white p-5 sm:p-6", shadow && "shadow-hard", bodyClassName)}>{children}</div>
    </section>
  );
}
