import { defineConfig, globalIgnores } from "eslint/config";
import nextVitals from "eslint-config-next/core-web-vitals";
import nextTs from "eslint-config-next/typescript";

const eslintConfig = defineConfig([
  ...nextVitals,
  ...nextTs,
  {
    settings: { next: { rootDir: ["apps/web/", "apps/member/", "apps/admin/"] } },
  },
  {
    // Module boundaries (DESIGN.md §7.2): outside a module, import only its public entry point
    // `@gdg/core/modules/<name>`, never its internals.
    files: ["apps/**/*.{ts,tsx}", "packages/ui/**/*.{ts,tsx}"],
    rules: {
      "no-restricted-imports": [
        "error",
        {
          patterns: [
            {
              group: ["@gdg/core/modules/*/*"],
              message: "Import a module through its public index: '@gdg/core/modules/<name>'.",
            },
          ],
        },
      ],
    },
  },
  {
    // The core package is UI-free and app-free: it must not depend on components or routes.
    files: ["packages/core/**/*.{ts,tsx}"],
    rules: {
      "no-restricted-imports": [
        "error",
        {
          patterns: [
            { group: ["@gdg/ui", "@gdg/ui/*"], message: "packages/core must not import UI code." },
            { group: ["@/*"], message: "packages/core must not import from an app." },
          ],
        },
      ],
    },
  },
  {
    // core/lib is infrastructure: no UI, no apps, and only public module entry points.
    files: ["packages/core/lib/**/*.{ts,tsx}"],
    rules: {
      "no-restricted-imports": [
        "error",
        {
          patterns: [
            { group: ["@gdg/ui", "@gdg/ui/*"], message: "packages/core must not import UI code." },
            { group: ["@/*"], message: "packages/core must not import from an app." },
            { group: ["@gdg/core/modules/*/*"], message: "Import a module through its public index: '@gdg/core/modules/<name>'." },
          ],
        },
      ],
    },
  },
  {
    // GDG Pass (/app) and the Console (/admin) are separate microfrontends: "/" and every site page belong to
    // apps/web, so links there must be full-document <a> navigations, never next/link or router.push.
    files: ["apps/member/**/*.{ts,tsx}", "apps/admin/**/*.{ts,tsx}"],
    rules: {
      "@next/next/no-html-link-for-pages": "off",
      "@next/next/no-location-assign-relative-destination": "off",
    },
  },
  globalIgnores([
    "**/.next/**",
    "**/out/**",
    "**/build/**",
    "**/next-env.d.ts",
    ".data/**",
    "packages/core/db/migrations/**",
    ".turbo/**",
  ]),
]);

export default eslintConfig;
