/**
 * Loads the repo-root .env.local and .env for scripts run from packages/core (migrate, seed,
 * grant, drizzle-kit, jobs). Earlier files win, matching Next's precedence. Real env vars beat both.
 */
import path from "node:path";
import { config } from "dotenv";

const cwd = process.cwd();
const root = path.basename(cwd) === "core" && path.basename(path.dirname(cwd)) === "packages" ? path.resolve(cwd, "../..") : cwd;
config({ path: [path.join(root, ".env.local"), path.join(root, ".env")], quiet: true });
