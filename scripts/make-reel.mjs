#!/usr/bin/env node
/**
 * Turns an event video into a small, muted background clip for the site.
 *
 *   npm run reel -- <input video> <name> [--start 00:00:04] [--length 10] [--caption "DevFest 2025"]
 *                   [--event devfest-2025] [--instagram https://www.instagram.com/reel/...]
 *
 * Writes apps/web/public/reels/<name>.mp4 (H.264, no audio, longest side 960px, about 1-2 MB for 10 s) and
 * <name>.jpg (the poster), then prints the entry to paste into apps/web/content/reels.ts.
 * Needs ffmpeg on PATH (Windows: `winget install Gyan.FFmpeg`, macOS: `brew install ffmpeg`).
 */
import { execFileSync } from "node:child_process";
import { mkdirSync, statSync } from "node:fs";
import { dirname, join, resolve } from "node:path";
import { fileURLToPath } from "node:url";
import { parseArgs } from "node:util";

const { values, positionals } = parseArgs({
  allowPositionals: true,
  options: {
    start: { type: "string", default: "0" },
    length: { type: "string", default: "10" },
    caption: { type: "string" },
    event: { type: "string" },
    instagram: { type: "string" },
  },
});

const [input, name] = positionals;
if (!input || !name || !/^[a-z0-9-]+$/.test(name)) {
  console.error("Usage: npm run reel -- <input video> <name, lowercase-with-dashes> [--start 00:00:04] [--length 10]");
  process.exit(1);
}
const seconds = Number(values.length);
if (!(seconds > 0 && seconds <= 20)) {
  console.error("--length must be between 1 and 20 seconds: background clips should be short.");
  process.exit(1);
}

try {
  execFileSync("ffmpeg", ["-version"], { stdio: "ignore" });
} catch {
  console.error("ffmpeg isn't on PATH. Install it (Windows: winget install Gyan.FFmpeg) and open a new terminal.");
  process.exit(1);
}

const root = resolve(dirname(fileURLToPath(import.meta.url)), "..");
const outDir = join(root, "apps/web/public/reels");
mkdirSync(outDir, { recursive: true });
const mp4 = join(outDir, `${name}.mp4`);
const jpg = join(outDir, `${name}.jpg`);

// Longest side 960px keeps the file small; tiles are at most ~430px wide on a 1280px screen.
const scale = "scale='if(gt(iw,ih),min(960,iw),-2)':'if(gt(iw,ih),-2,min(960,ih))',fps=30";

execFileSync(
  "ffmpeg",
  ["-y", "-ss", values.start, "-t", String(seconds), "-i", input, "-an", "-vf", scale,
    "-c:v", "libx264", "-profile:v", "high", "-preset", "slow", "-crf", "28", "-pix_fmt", "yuv420p",
    "-movflags", "+faststart", mp4],
  { stdio: "inherit" },
);
execFileSync("ffmpeg", ["-y", "-ss", "1", "-i", mp4, "-frames:v", "1", "-q:v", "4", jpg], { stdio: "inherit" });

const mb = (f) => (statSync(f).size / 1024 / 1024).toFixed(2);
console.log(`\nWrote public/reels/${name}.mp4 (${mb(mp4)} MB) and ${name}.jpg (${mb(jpg)} MB).`);
if (statSync(mp4).size > 3 * 1024 * 1024) console.warn("That's over 3 MB: try a shorter --length.");

const entry = {
  src: `/reels/${name}.mp4`,
  poster: `/reels/${name}.jpg`,
  caption: values.caption ?? name.replace(/-/g, " "),
  ...(values.event ? { event: values.event } : {}),
  ...(values.instagram ? { instagram: values.instagram } : {}),
};
console.log("\nAdd this to the list in apps/web/content/reels.ts:\n");
console.log(`  ${JSON.stringify(entry, null, 2).replace(/"(\w+)":/g, "$1:").replace(/\n/g, "\n  ")},`);
