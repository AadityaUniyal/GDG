import Link from "next/link";
import type { BadgeSheet } from "@gdg/core/modules/hub";
import { cn } from "@gdg/ui/ui/cn";
import { BADGE_COPY, LockedSticker, Sticker, stickerAngle } from "./stickers";
import { StickerUnlock } from "./sticker-unlock";

/** Where stickers land on the lid, in % of the lid (the middle is left for the camera dot). */
const SLOTS = [
  [16, 26],
  [40, 20],
  [70, 24],
  [86, 56],
  [20, 70],
  [46, 74],
  [70, 74],
  [60, 46],
] as const;

const DATE = new Intl.DateTimeFormat("en-IN", { day: "numeric", month: "short", timeZone: "Asia/Kolkata" });

/**
 * "Your laptop" (board 14): earned stickers sit on Forky's laptop lid at the slight angle they landed at; the sheet
 * underneath lists every sticker, with locked ones as a dashed "?" that says how to earn it. Shown on the hub Home
 * to registered participants.
 */
export function Laptop({ sheet, userId, slug, git }: { sheet: BadgeSheet; userId: string; slug: string; git: boolean }) {
  const earned = sheet.badges.filter((b) => b.earned);
  const checks = sheet.sessionTotal > 0 ? `${sheet.attended}/${sheet.sessionTotal}` : undefined;
  const tab = "absolute top-0 left-5 rounded-t-xl border-2 border-b-0 border-ink px-3 pt-1 pb-2.5 font-mono text-xs font-bold tracking-wide uppercase";

  return (
    <section className="relative flex flex-col pt-8" aria-labelledby="laptop-h">
      <span id="laptop-h" className={cn(tab, "bg-g-green-pastel")}>
        {git ? "Your laptop" : "Your stickers"} · {earned.length}/{sheet.badges.length}
      </span>
      <div data-laptop className="hub-lift relative grid gap-6 rounded-[var(--radius-tile)] border-2 border-ink bg-g-green-pastel p-5 md:grid-cols-[minmax(0,1.1fr)_minmax(0,1fr)]">
        <div>
          <div data-lid className="relative aspect-[16/10] w-full rounded-2xl border-2 border-ink bg-ink shadow-[inset_0_0_0_6px_#2b2b2b]">
            <span aria-hidden className="absolute top-[44%] left-1/2 size-[9%] -translate-1/2 rounded-full bg-white/20" />
            {earned.length === 0 && (
              <p className="absolute inset-x-6 bottom-5 text-center font-mono text-xs text-white/70">No stickers yet. Your first one lands here.</p>
            )}
            {earned.map((b, i) => {
              const [x, y] = SLOTS[i % SLOTS.length];
              const copy = BADGE_COPY[b.key];
              return (
                <span
                  key={b.key}
                  data-sticker={b.key}
                  tabIndex={0}
                  className="group absolute w-[22%] -translate-1/2 outline-none"
                  style={{ left: `${x}%`, top: `${y}%`, rotate: `${stickerAngle(userId, b.key)}deg` }}
                >
                  <Sticker k={b.key} size={200} checks={checks} className="h-auto w-full drop-shadow-[2px_3px_0_rgba(0,0,0,.35)]" title={copy.name} />
                  <span
                    role="tooltip"
                    className="pointer-events-none absolute top-full left-1/2 z-10 mt-1 hidden w-max max-w-44 -translate-x-1/2 rounded-lg border-2 border-ink bg-white px-2 py-1 text-center text-xs text-ink group-hover:block group-focus-visible:block"
                    style={{ rotate: `${-stickerAngle(userId, b.key)}deg` }}
                  >
                    <strong>{copy.name}</strong>
                    <span className="block text-ink-muted">
                      {copy.how}
                      {b.earnedAt ? ` · ${DATE.format(b.earnedAt)}` : ""}
                    </span>
                  </span>
                </span>
              );
            })}
          </div>
          <div aria-hidden className="mx-auto h-2.5 w-[106%] -translate-x-[3%] rounded-b-xl border-2 border-t-0 border-ink bg-[#9a9a9a]" />
          <p className="mt-3 text-sm text-ink-muted">Hover or tab to a sticker to see what it&apos;s for and when you got it.</p>
          <Link href={`/e/${slug}/card`} className="mt-3 inline-flex min-h-11 items-center gap-2 rounded-full border-2 border-ink bg-white px-4 font-bold shadow-[3px_3px_0_0_var(--color-ink)] transition-[translate,box-shadow] duration-150 hover:-translate-y-0.5 active:translate-x-0.5 active:translate-y-0.5 active:shadow-none">
            Make your share card <span aria-hidden>→</span>
          </Link>
        </div>

        <ul className="grid grid-cols-2 gap-3 self-start sm:grid-cols-4 md:grid-cols-2 lg:grid-cols-4" aria-label="All stickers">
          {sheet.badges.map((b) => {
            const copy = BADGE_COPY[b.key];
            return (
              <li key={b.key} className="flex flex-col items-center text-center">
                {b.earned ? <Sticker k={b.key} size={56} checks={checks} /> : <LockedSticker size={56} />}
                <span className={cn("mt-1 text-sm font-bold", !b.earned && "text-ink-muted")}>{copy.name}</span>
                <span className="text-[11px] leading-tight text-ink-muted">{copy.how}</span>
                {b.points && <span className="mt-1 rounded-full bg-white px-2 py-0.5 font-mono text-[10px] font-bold">{b.points}</span>}
                <span className="sr-only">{b.earned ? "earned" : "not earned yet"}</span>
              </li>
            );
          })}
        </ul>
        <StickerUnlock earned={earned.map((b) => b.key)} storageKey={`${slug}:${userId}`} checks={checks ?? ""} />
      </div>
    </section>
  );
}
