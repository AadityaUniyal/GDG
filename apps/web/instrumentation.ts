/**
 * Start-up timing, to find out why about 1 in 20 first loads stalls for 5-22 s before our code runs (measured
 * 2026-12-23). Next calls register() once per new server instance, so every "[perf] boot" line in the Vercel logs
 * is a cold start: uptimeMs is how long Node took to get here, and the line sits on the request that caused it.
 * Only on Vercel; local dev stays quiet. Remove once the cause is known (docs/DEPLOY.md, "Slow first loads").
 */
export async function register() {
  // Imported only on Node: this file is also compiled for the Edge runtime, which has no process.uptime().
  if (process.env.NEXT_RUNTIME === "nodejs") {
    const { logBoot } = await import("./lib/perf-boot");
    logBoot();
  }
}
