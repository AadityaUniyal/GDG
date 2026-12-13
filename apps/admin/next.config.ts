import path from "node:path";
import { loadEnvConfig } from "@next/env";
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

// The admin app, served under /admin by the microfrontends group, or by the public site's rewrites.

// Requests reach this app through the public site's address (SITE_URL), so its forms post with that Origin.
// Server actions reject an Origin that differs from this app's host unless it is listed here.
const siteHost = process.env.SITE_URL ? new URL(process.env.SITE_URL).host : undefined;

const nextConfig: NextConfig = {
  cacheComponents: true,
  partialPrefetching: true,
  outputFileTracingRoot: repoRoot,
  poweredByHeader: false,
  experimental: {
    serverActions: { allowedOrigins: siteHost ? [siteHost] : [] },
  },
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

export default withMicrofrontends(nextConfig);
