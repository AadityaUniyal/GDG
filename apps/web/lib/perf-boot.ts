/** Node-only half of instrumentation.ts: one "[perf] boot" line per new server instance, on Vercel only. */
export function logBoot() {
  if (!process.env.VERCEL) return;
  console.log(
    `[perf] boot ${JSON.stringify({
      uptimeMs: Math.round(process.uptime() * 1000),
      at: new Date().toISOString(),
      region: process.env.VERCEL_REGION,
      rssMb: Math.round(process.memoryUsage().rss / 1e6),
    })}`,
  );
}
