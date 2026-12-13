/** Public base URL, without a trailing slash. Set SITE_URL in production. */
export const siteUrl = (process.env.SITE_URL ?? process.env.BETTER_AUTH_URL ?? "http://localhost:3000").replace(/\/$/, "");
