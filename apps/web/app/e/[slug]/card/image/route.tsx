/**
 * "My event" share card (board 14): a 1080×1350 portrait image made on the server, never a screenshot of the page.
 * Only the signed-in participant can make theirs. It shows what they pick: the handle is on by default, the real
 * name only with `?name=1`, and every number comes from their own records.
 */
import { readFile } from "node:fs/promises";
import { join } from "node:path";
import { ImageResponse } from "next/og";
import { eq } from "drizzle-orm";
import { profiles, resolveFeatures, resolveTheme } from "@gdg/core/db/schema";
import { getUserRoles } from "@gdg/core/lib/auth/rbac";
import { getCurrentUser } from "@gdg/core/lib/auth/session";
import { db } from "@gdg/core/lib/db";
import { getEvent } from "@gdg/core/modules/events";
import { getBadges, getHubAccess, getLeaderboard, standingFor } from "@gdg/core/modules/hub";
import { Sticker } from "@/components/hub/stickers";
import { DISCLAIMER } from "@/components/hub/gsoc-burst";

const INK = "#1e1e1e";
const MUTED = "#5f5f5f";
const SIZE = { width: 1080, height: 1350 };
const logo = readFile(join(process.cwd(), "public/brand/gdg-mark-wordmark.png"), "base64").then((b) => `data:image/png;base64,${b}`);

export async function GET(req: Request, ctx: RouteContext<"/e/[slug]/card/image">) {
  const { slug } = await ctx.params;
  const event = await getEvent(slug);
  if (!event || !resolveFeatures(event.features).hub) return new Response("Not found", { status: 404 });
  const user = await getCurrentUser();
  if (!user) return new Response("Sign in first", { status: 401 });
  const access = await getHubAccess(db, event.id, user.id, await getUserRoles(user.id));
  const registrationId = access.kind === "none" ? null : access.registrationId;
  if (!registrationId) return new Response("Only registered participants have a card", { status: 403 });

  const features = resolveFeatures(event.features);
  const git = resolveTheme(event.theme).skin === "git";
  const showName = new URL(req.url).searchParams.get("name") === "1";
  const [sheet, board, profile, src] = await Promise.all([
    getBadges(db, { eventId: event.id, userId: user.id, registrationId, attendancePoints: features.attendancePoints }),
    features.leaderboard && features.leaderboardVisibility !== "hidden"
      ? // A frozen board shows the rank at the freeze, same as the leaderboard page participants see.
        getLeaderboard(db, event.id, { asOf: features.leaderboardFrozenAt ? new Date(features.leaderboardFrozenAt) : null })
      : Promise.resolve([]),
    db
      .select({ handle: profiles.handle })
      .from(profiles)
      .where(eq(profiles.userId, user.id))
      .limit(1)
      .then((r) => r[0] ?? null),
    logo,
  ]);
  const rank = standingFor(board, user.id).rank;
  const who = showName ? user.name : profile?.handle ? profile.handle : "participant";
  const earned = sheet.badges.filter((b) => b.earned);
  const stats = [
    { big: String(sheet.prs), small: sheet.prs === 1 ? "PR accepted" : "PRs accepted" },
    { big: `${sheet.attended}/${sheet.sessionTotal}`, small: "sessions" },
    ...(rank ? [{ big: `#${rank}`, small: "rank" }] : []),
  ];
  const title = git && event.title.toUpperCase().includes("ZERO2PR") ? null : event.title;

  return new ImageResponse(
    (
      <div style={{ width: "100%", height: "100%", display: "flex", padding: 60, background: "#fffdf3" }}>
        <div
          style={{
            flex: 1,
            display: "flex",
            flexDirection: "column",
            background: "#ccf6c5",
            border: `6px solid ${INK}`,
            borderRadius: 48,
            boxShadow: `16px 16px 0 ${INK}`,
            padding: "64px 64px 48px",
            color: INK,
          }}
        >
          <div style={{ display: "flex", alignItems: "center", gap: 18 }}>
            {title ? (
              <div style={{ fontSize: 72, fontWeight: 800, letterSpacing: -2 }}>{title}</div>
            ) : (
              <div style={{ display: "flex", alignItems: "center", gap: 18, fontSize: 92, fontWeight: 900, letterSpacing: -3 }}>
                <span>ZERO</span>
                <div style={{ display: "flex", alignItems: "center" }}>
                  <div style={{ width: 34, height: 8, background: INK }} />
                  <div style={{ width: 42, height: 42, borderRadius: 21, border: `8px solid ${INK}`, background: "#5cdb6d" }} />
                  <div style={{ width: 34, height: 8, background: INK }} />
                </div>
                <span>PR</span>
              </div>
            )}
            <div style={{ display: "flex", padding: "6px 20px", border: `4px solid ${INK}`, borderRadius: 999, background: "#ffd427", fontSize: 30, fontWeight: 800 }}>
              {event.startsAt.getUTCFullYear()}
            </div>
          </div>
          <div style={{ display: "flex", marginTop: 28, fontSize: 34, fontFamily: "monospace", color: "#188038" }}>
            {`$ git log --author="${who}"`}
          </div>

          <div style={{ display: "flex", gap: 28, marginTop: 56 }}>
            {stats.map((s) => (
              <div
                key={s.small}
                style={{ display: "flex", flexDirection: "column", alignItems: "center", padding: "26px 36px", background: "white", border: `5px solid ${INK}`, borderRadius: 28, minWidth: 220 }}
              >
                <div style={{ fontSize: 76, fontWeight: 900 }}>{s.big}</div>
                <div style={{ fontSize: 26, color: MUTED }}>{s.small}</div>
              </div>
            ))}
          </div>

          <div style={{ display: "flex", flexWrap: "wrap", gap: 22, marginTop: 60 }}>
            {earned.length === 0 ? (
              <div style={{ fontSize: 30, color: MUTED }}>Stickers land here as you earn them.</div>
            ) : (
              earned.map((b) => <Sticker key={b.key} k={b.key} size={170} plain />)
            )}
          </div>

          <div style={{ display: "flex", marginTop: "auto", alignItems: "center", justifyContent: "space-between" }}>
            {/* next/og (Satori) only understands a plain <img>. */}
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img src={src} width={300} height={61} alt="" />
            {git && <div style={{ fontSize: 22, color: MUTED }}>{DISCLAIMER}</div>}
          </div>
        </div>
      </div>
    ),
    { ...SIZE, headers: { "Cache-Control": "private, no-store" } },
  );
}
