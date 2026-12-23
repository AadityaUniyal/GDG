/** Which sign-in methods are configured. Kept free of Better Auth imports so pages can read it cheaply. */
export const authProviders = {
  google: Boolean(process.env.GOOGLE_CLIENT_ID && process.env.GOOGLE_CLIENT_SECRET),
  // Never on in production, whatever the env var says.
  devLogin: process.env.DEV_LOGIN === "true" && process.env.NODE_ENV !== "production",
};

/**
 * Only allow same-site relative redirects after sign-in (prevents open redirects). Without one, sign-in ends at
 * /dashboard, which sends staff to the Console and members to GDG Pass.
 */
export function safeNext(next: string | null | undefined): string {
  return next && next.startsWith("/") && !next.startsWith("//") && !next.startsWith("/\\") ? next : "/dashboard";
}
