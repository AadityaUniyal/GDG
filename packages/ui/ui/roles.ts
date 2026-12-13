/**
 * Launchpad colour roles: each Google colour has one job across the site, GDG Pass and the Console.
 * Colour is never the only signal; pair it with an icon or a label (WCAG 1.4.1).
 *
 * - learn (blue): events, tickets, workshops, study jams
 * - build (green): projects, profile and portfolio, tasks
 * - celebrate (yellow): badges, streaks, certificates
 * - live (red): happening now, deadlines, alerts and news
 */
export type Role = "learn" | "build" | "celebrate" | "live";

export const ROLES: Record<Role, { label: string; fill: string; pastel: string; text: string }> = {
  learn: { label: "Learn", fill: "bg-g-blue", pastel: "bg-g-blue-pastel", text: "text-g-blue-text" },
  build: { label: "Build", fill: "bg-g-green", pastel: "bg-g-green-pastel", text: "text-g-green-text" },
  celebrate: { label: "Celebrate", fill: "bg-g-yellow", pastel: "bg-g-yellow-pastel", text: "text-g-yellow-text" },
  live: { label: "Live", fill: "bg-g-red", pastel: "bg-g-red-pastel", text: "text-g-red-text" },
};

/** Pastel background for a role, or white for neutral surfaces (home, Byte). */
export const pastel = (role?: Role) => (role ? ROLES[role].pastel : "bg-white");
