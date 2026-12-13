import type { ReactNode } from "react";
import { BuddyAvatar, type Mood } from "../buddy/buddy-avatar";
import { cn } from "./cn";

/** Launchpad rule: an empty screen is never just empty. Byte explains what goes here and what to do next. */
export function EmptyState({
  title,
  children,
  action,
  mood = "thinking",
  compact = false,
  className,
}: {
  title: string;
  children?: ReactNode;
  action?: ReactNode;
  mood?: Mood;
  compact?: boolean;
  className?: string;
}) {
  return (
    <div className={cn("flex flex-col items-center text-center", compact ? "gap-1 py-4" : "gap-2 py-8", className)}>
      <BuddyAvatar mood={mood} size={compact ? 52 : 76} track={false} />
      <p className={cn("mt-2 font-medium", compact ? "text-base" : "text-lg")}>{title}</p>
      {children && <div className="max-w-sm text-sm leading-relaxed text-ink-muted">{children}</div>}
      {action && <div className="mt-3">{action}</div>}
    </div>
  );
}
