import type { ComponentProps } from "react";
import { cn } from "./cn";

/** "Code-style" metadata line in Google Sans Code, as the brand guide intends for the mono face. */
export function MonoLabel({ className, ...props }: ComponentProps<"p">) {
  return <p className={cn("font-mono text-sm tracking-wide text-ink-muted uppercase", className)} {...props} />;
}
