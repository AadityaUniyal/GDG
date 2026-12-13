import { readFileSync } from "node:fs";
import path from "node:path";
import { loadEnvConfig } from "@next/env";
import { MicrofrontendConfigIsomorphic } from "@vercel/microfrontends/config";
import { withMicrofrontends } from "@vercel/microfrontends/next/config";
import type { NextConfig } from "next";

// One .env / .env.local at the repo root serves every app locally (on Vercel, each project has its own env).
const repoRoot = path.resolve(process.cwd(), "../..");
// forceReload: Next has already cached the app folder's (empty) env by the time this file runs.
loadEnvConfig(repoRoot, process.env.NODE_ENV !== "production", console, true);

// Baseline security headers (DESIGN.md §12.2).
const securityHeaders = [
  { key: "Strict-Transport-Security", value: "max-age=63072000; includeSubDomains; preload" },
  { key: "X-Content-Type-Options", value: "nosniff" },
  { key: "Referrer-Policy", value: "strict-origin-when-cross-origin" },
  { key: "X-Frame-Options", value: "DENY" },
  { key: "Permissions-Policy", value: "camera=(), microphone=(), geolocation=()" },
];

// The public site: the default app of the microfrontends group (see microfrontends.json).

// Free multi-zones. On the Hobby plan there is no microfrontends group, so this site forwards each child
// app's paths and asset folder (`/vc-ap-…/_next/…`) to that app's own deployment with plain rewrites.
// Paths and asset prefixes come from microfrontends.json, so both setups route the same way. Locally the
// microfrontends proxy on :3000 does the routing, so this only runs on Vercel or when a zone URL is set.
const zoneUrls: Record<string, string | undefined> = {
  "gdg-geu-member": process.env.MEMBER_APP_URL ?? (process.env.VERCEL ? "https://gdg-geu-member.vercel.app" : undefined),
  "gdg-geu-admin": process.env.ADMIN_APP_URL ?? (process.env.VERCEL ? "https://gdg-geu-admin.vercel.app" : undefined),
};

function zoneRewrites() {
  const config = new MicrofrontendConfigIsomorphic({
    config: JSON.parse(readFileSync(path.join(process.cwd(), "microfrontends.json"), "utf8")),
  });
  return config.getChildApplications().flatMap((app) => {
    const origin = zoneUrls[app.name]?.replace(/\/+$/, "");
    if (!origin) return [];
    const paths = app.routing.filter((group) => !group.flag).flatMap((group) => group.paths);
    return [`/${app.getAssetPrefix()}/:path+`, ...paths].map((source) => ({
      source,
      destination: `${origin}${source}`,
    }));
  });
}

const nextConfig: NextConfig = {
  cacheComponents: true,
  partialPrefetching: true,
  output: "standalone", // lets the same build run in Docker (DESIGN.md §6.3)
  outputFileTracingRoot: repoRoot,
  poweredByHeader: false,
  transpilePackages: ["@gdg/core", "@gdg/ui"],
  turbopack: {
    root: repoRoot,
    rules: {
      "*.css": {
        loaders: ["@tailwindcss/turbopack"],
        as: "*.css",
      },
    },
  },
  async headers() {
    return [
      { source: "/:path*", headers: securityHeaders },
    ];
  },
  async rewrites() {
    // beforeFiles: checked before this site's own pages, so its catch-alls never swallow /app or /admin.
    return { beforeFiles: zoneRewrites(), afterFiles: [], fallback: [] };
  },
};

export default withMicrofrontends(nextConfig);
