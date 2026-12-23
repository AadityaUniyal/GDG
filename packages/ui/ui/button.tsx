import Link from "next/link";
import type { ComponentProps } from "react";
import { cn } from "./cn";

type Variant = "primary" | "secondary" | "ghost" | "pop";
type Size = "md" | "lg";

const base =
  "inline-flex min-h-11 items-center justify-center gap-2 rounded-full border-2 font-medium transition-[translate,background-color,box-shadow] duration-150 disabled:pointer-events-none disabled:opacity-50";

const lift = "hover:-translate-y-0.5 active:translate-y-0";

// Primary is Black 02 + white (16.7:1). Brand colours stay as accents (DESIGN.md §16.4): primary and secondary
// sit on a hard shadow in the section colour (the `press` utility in brand.css) and press into it.
// "pop" is Launchpad's colourful call to action: a hard ink shadow the button presses into. It defaults to
// yellow; pass a background class (e.g. "bg-g-blue-ht") to recolour it. Ink text on every brand fill passes AA.
const variants: Record<Variant, string> = {
  primary: "press border-ink bg-ink text-white hover:bg-black",
  secondary: "press border-ink bg-white text-ink hover:bg-off-white [--press:var(--color-ink)]",
  ghost: `border-transparent bg-transparent text-ink hover:bg-off-white ${lift}`,
  pop: "border-ink text-ink shadow-[4px_4px_0_0_var(--color-ink)] hover:-translate-y-0.5 hover:shadow-[6px_6px_0_0_var(--color-ink)] active:translate-x-1 active:translate-y-1 active:shadow-none",
};

const POP_DEFAULT = "bg-g-yellow";
const hasBg = (className?: string) => !!className && /(^|\s)bg-/.test(className);

const sizes: Record<Size, string> = {
  md: "px-5 py-2 text-base",
  lg: "px-7 py-3 text-lg",
};

type Common = { variant?: Variant; size?: Size };

export function Button({ variant = "primary", size = "md", className, ...props }: Common & ComponentProps<"button">) {
  return <button className={cn(base, variants[variant], variant === "pop" && !hasBg(className) && POP_DEFAULT, sizes[size], className)} {...props} />;
}

export function ButtonLink({ variant = "primary", size = "md", className, ...props }: Common & ComponentProps<typeof Link>) {
  return <Link className={cn(base, variants[variant], variant === "pop" && !hasBg(className) && POP_DEFAULT, sizes[size], className)} {...props} />;
}

/**
 * A link to another app on the same domain (site ⇄ /app ⇄ /admin). A plain <a>, because Next's
 * client router can't navigate into a different app: the browser does a full load instead, which
 * the cross-document view transition in brand.css animates.
 */
export function AppLink({ variant = "primary", size = "md", className, ...props }: Common & ComponentProps<"a">) {
  return <a className={cn(base, variants[variant], variant === "pop" && !hasBg(className) && POP_DEFAULT, sizes[size], className)} {...props} />;
}
