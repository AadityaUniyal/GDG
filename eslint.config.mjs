import { defineConfig, globalIgnores } from "eslint/config";
import nextVitals from "eslint-config-next/core-web-vitals";
import nextTs from "eslint-config-next/typescript";

const eslintConfig = defineConfig([
  ...nextVitals,
  ...nextTs,
  {
    settings: { next: { rootDir: ["apps/web/"] } },
  },
  {
    // `const { secret, ...rest } = row` is how we drop a field before it reaches a page: the dropped name is
    // meant to go unused.
    rules: { "@typescript-eslint/no-unused-vars": ["warn", { ignoreRestSiblings: true }] },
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
    // The site, GDG Pass (/app) and the Console (/admin) each keep their own layout and stylesheet. Links between
    // the three are full-document <a> navigations (AppLink), never next/link or router.push, so each part's CSS
    // stays on its own pages and the cross-document launch transition runs.
    files: [
      "apps/web/app/app/**/*.{ts,tsx}",
      "apps/web/app/admin/**/*.{ts,tsx}",
      "apps/web/components/{admin,console,pass,shell}/**/*.{ts,tsx}",
      "apps/web/components/icons.tsx",
      "apps/web/lib/member.ts",
    ],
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
