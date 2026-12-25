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

// Official channels. Add GitHub once the chapter account exists.
export const socialLinks = [
  { href: "https://www.instagram.com/gdg.geu", label: "Instagram" },
  { href: "https://www.linkedin.com/company/dscgeu/", label: "LinkedIn" },
] as const;

/** The chapter's WhatsApp community: where "Join the community" goes. */
export const communityLink = { href: "https://chat.whatsapp.com/GnNRnAhYBtV13BRxk3LRhb", label: "WhatsApp community" } as const;
