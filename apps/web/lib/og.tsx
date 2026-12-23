/**
 * Link-preview images (WhatsApp, LinkedIn, X) in the Launchpad style: a white card with an ink border and hard
 * shadow on a pastel dotted background. The GDG mark is the official file from public/brand, used as is.
 */
import { readFile } from "node:fs/promises";
import { join } from "node:path";
import { ImageResponse } from "next/og";

export const OG_SIZE = { width: 1200, height: 630 };

const INK = "#1e1e1e";
const MUTED = "#5f5f5f";
export const PASTEL = { blue: "#c3ecf6", green: "#ccf6c5", yellow: "#ffe7a5", red: "#f8d8d8" } as const;
const DOTS = ["#4285f4", "#ea4335", "#f9ab00", "#34a853"];

const logo = readFile(join(process.cwd(), "public/brand/gdg-mark-wordmark.png"), "base64").then((b) => `data:image/png;base64,${b}`);

export async function ogCard({
  eyebrow,
  title,
  lines = [],
  chips = [],
  tone = "blue",
}: {
  eyebrow: string;
  title: string;
  lines?: string[];
  chips?: string[];
  tone?: keyof typeof PASTEL;
}) {
  const src = await logo;
  const big = title.length > 42 ? 60 : 76;
  return new ImageResponse(
    (
      <div
        style={{
          width: "100%",
          height: "100%",
          display: "flex",
          padding: 56,
          background: PASTEL[tone],
          backgroundImage: `radial-gradient(${INK}22 2px, transparent 2px)`,
          backgroundSize: "28px 28px",
        }}
      >
        <div
          style={{
            flex: 1,
            display: "flex",
            flexDirection: "column",
            justifyContent: "space-between",
            background: "white",
            border: `4px solid ${INK}`,
            borderRadius: 40,
            boxShadow: `14px 14px 0 ${INK}`,
            padding: "48px 56px",
            color: INK,
          }}
        >
          <div style={{ display: "flex", alignItems: "center", justifyContent: "space-between" }}>
            <div style={{ display: "flex", flexDirection: "column" }}>
              {/* 1920×390 source scaled to 340 wide. next/og (Satori) only understands a plain <img>. */}
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img src={src} width={340} height={69} alt="" />
              <div style={{ marginTop: -14, marginLeft: 91, fontSize: 22, color: "#4285f4" }}>Graphic Era University</div>
            </div>
            <div style={{ display: "flex", gap: 10 }}>
              {DOTS.map((c) => (
                <div key={c} style={{ width: 18, height: 18, borderRadius: 9, background: c, border: `2px solid ${INK}` }} />
              ))}
            </div>
          </div>

          <div style={{ display: "flex", flexDirection: "column" }}>
            <div style={{ fontSize: 26, letterSpacing: 3, textTransform: "uppercase", color: MUTED, fontFamily: "monospace" }}>{eyebrow}</div>
            <div style={{ marginTop: 14, fontSize: big, fontWeight: 600, lineHeight: 1.05, letterSpacing: -2, maxWidth: 980 }}>{title}</div>
            {lines.map((l) => (
              <div key={l} style={{ marginTop: 14, fontSize: 30, color: MUTED }}>
                {l}
              </div>
            ))}
          </div>

          <div style={{ display: "flex", gap: 12, minHeight: 52 }}>
            {chips.slice(0, 4).map((c) => (
              <div key={c} style={{ display: "flex", alignItems: "center", padding: "8px 22px", border: `3px solid ${INK}`, borderRadius: 999, fontSize: 24, background: PASTEL[tone] }}>
                {c}
              </div>
            ))}
          </div>
        </div>
      </div>
    ),
    OG_SIZE,
  );
}
