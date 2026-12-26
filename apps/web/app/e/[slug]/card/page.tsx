import type { Metadata } from "next";
import Link from "next/link";
import { redirect } from "next/navigation";
import { Suspense } from "react";
import { getHub } from "@/lib/hub";

export const metadata: Metadata = { title: "Your share card", robots: { index: false } };

export default function CardPage(props: PageProps<"/e/[slug]/card">) {
  return (
    <Suspense fallback={<div aria-busy="true" className="skeleton mx-auto h-[32rem] max-w-xl rounded-[var(--radius-card)]" />}>
      <Card {...props} />
    </Suspense>
  );
}

/**
 * Share card picker (board 14): a preview of the server-made image, a choice to show the real name (off by default;
 * the profile handle shows otherwise) and a download link. Nothing is posted anywhere from here.
 */
async function Card({ params, searchParams }: PageProps<"/e/[slug]/card">) {
  const { slug } = await params;
  const { realAccess } = await getHub(slug);
  if (realAccess.kind === "none" || !realAccess.registrationId) redirect(`/e/${slug}`);
  const showName = (await searchParams).name === "1";
  const src = `/e/${slug}/card/image${showName ? "?name=1" : ""}`;

  return (
    <div className="mx-auto max-w-3xl space-y-6">
      <div>
        <Link href={`/e/${slug}`} className="text-sm font-medium underline underline-offset-4">
          <span aria-hidden>←</span> Back to Home
        </Link>
        <h1 className="mt-3 text-3xl font-black tracking-tight">Your share card</h1>
        <p className="mt-1 text-ink-muted">Made from your own sessions, pull requests and stickers. Download it and post it wherever you like.</p>
      </div>
      <div className="grid items-start gap-6 md:grid-cols-[minmax(0,1fr)_16rem]">
        {/* A plain <img>: the card is a per-person image from our own route, so next/image's optimiser adds nothing. */}
        {/* eslint-disable-next-line @next/next/no-img-element */}
        <img src={src} width={1080} height={1350} alt="Your share card" className="h-auto w-full rounded-2xl border-2 border-ink bg-white" />
        <div className="space-y-4 rounded-2xl border-2 border-ink bg-white p-5">
          <form className="space-y-3">
            <label className="flex items-start gap-3 text-sm font-medium">
              <input type="checkbox" name="name" value="1" defaultChecked={showName} className="mt-0.5 size-5 shrink-0 accent-ink" />
              <span>
                Show my real name
                <span className="block font-normal text-ink-muted">Off: your profile handle shows instead.</span>
              </span>
            </label>
            <button type="submit" className="min-h-11 w-full rounded-full border-2 border-ink bg-white px-4 font-bold">
              Update preview
            </button>
          </form>
          <a
            href={src}
            download={`${slug}-card.png`}
            className="flex min-h-11 items-center justify-center rounded-full border-2 border-ink bg-ink px-4 font-bold text-white shadow-[3px_3px_0_0_var(--color-g-green)]"
          >
            Download PNG
          </a>
          <p className="text-xs text-ink-muted">1080 × 1350, the size Instagram uses for portrait posts.</p>
        </div>
      </div>
    </div>
  );
}
