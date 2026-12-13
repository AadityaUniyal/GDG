import Link from "next/link";
import { cn } from "../ui/cn";

/**
 * Official GDG on Campus horizontal logo (Light), from the brand guide's "Logo: Horizontal" template
 * (Google Drawings, "GDG On Campus - Horizontal - Light").
 *
 * The template is the official mark + "Google Developer Group" wordmark as a transparent PNG
 * (public/brand/gdg-mark-wordmark.png, used unmodified) plus one editable text line, which ships as
 * "Editable University". We set that line to the chapter name exactly where the template puts it:
 * Google Sans Regular, #4285F4, cap height 53.45 units (= 74.24px at Google Sans's 0.72 cap ratio),
 * baseline y = 283.69, left edge x = 526.2 (origin 521 after the "E" side bearing).
 * Inline SVG so the text uses the page's self-hosted Google Sans. Don't redraw the mark.
 */
export const CHAPTER_NAME = "Graphic Era University";

export function GdgLogo({ className, title = `Google Developer Groups on Campus, ${CHAPTER_NAME}` }: { className?: string; title?: string }) {
  return (
    <svg
      viewBox="100 84 1712 222"
      width={1712}
      height={222}
      {...(title ? { role: "img", "aria-label": title } : { "aria-hidden": true })}
      className={className}
    >
      <image href="/brand/gdg-mark-wordmark.png" x="0" y="0" width="1920" height="390" />
      <text
        x="521"
        y="283.69"
        fill="#4285f4"
        fontSize="74.24"
        fontWeight={400}
        style={{ fontFamily: "var(--font-google-sans), 'Google Sans', sans-serif" }}
      >
        {CHAPTER_NAME}
      </text>
    </svg>
  );
}

export function BrandLockup({ className }: { className?: string }) {
  return (
    <Link href="/" className="flex shrink-0 items-center" aria-label={`GDG on Campus ${CHAPTER_NAME}, home`}>
      <GdgLogo title="" className={cn("h-9 w-auto sm:h-10", className)} />
    </Link>
  );
}
