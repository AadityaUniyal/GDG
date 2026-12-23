import path from "node:path";
import { loadEnvConfig } from "@next/env";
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

// One app serves the public site, GDG Pass (/app) and the Console (/admin). Until 2026-12-23 they were three
// Vercel projects joined by rewrites; see docs/DEPLOY.md.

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
      // The check-in scanner is the only route allowed to use the camera.
      {
        source: "/admin/checkin/:path*",
        headers: [{ key: "Permissions-Policy", value: "camera=(self), microphone=(), geolocation=()" }],
      },
    ];
  },
};

export default nextConfig;
