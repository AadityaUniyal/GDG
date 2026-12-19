/** One navigation config for every page (fixes the inconsistent-nav problem noted in DESIGN.md §2). */
export const mainNav = [
  { href: "/events", label: "Events" },
  { href: "/showcase", label: "Showcase" },
  { href: "/team", label: "Team" },
  { href: "/about", label: "About" },
] as const;

export const footerNav = [
  { href: "/code-of-conduct", label: "Code of Conduct" },
  { href: "/privacy", label: "Privacy" },
] as const;
// /design is an internal reference page (noindex, disallowed in robots.ts), so it isn't linked publicly.

// Official channels. Add LinkedIn/GitHub once the chapter accounts exist.
export const socialLinks = [{ href: "https://www.instagram.com/gdg.geu", label: "Instagram" }] as const;
