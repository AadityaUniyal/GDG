/**
 * Short clips from the chapter's own events, played muted behind the "From the room" band on the home page and
 * as a recap on an event's page. Nothing shows until this list has entries.
 *
 * To add one (docs/REELS.md has the details):
 *   1. Use footage the chapter owns: the original phone video, or the file from Instagram's "Download your
 *      information" export of the chapter account. Don't rip other people's posts.
 *   2. `npm run reel -- <video file> <name> --start 00:00:04 --length 10` writes public/reels/<name>.mp4 and
 *      <name>.jpg (muted, about 1-2 MB) and prints the entry to paste below.
 *   3. Commit both files and the entry.
 *
 * Clips are cropped to fill tall tiles, so vertical (9:16) footage like Instagram Reels fits best.
 */
export type Reel = {
  /** Muted MP4 (H.264) under /reels. */
  src: string;
  /** Still frame shown before playing, under reduced motion and on Save-Data. */
  poster: string;
  /** Short label shown on the clip, e.g. "DevFest 2025". */
  caption: string;
  /** Slug of the event it was filmed at: the clip also shows as that event's recap. */
  event?: string;
  /** The chapter's Instagram post with the full video, linked from the caption. */
  instagram?: string;
};

export const reels: readonly Reel[] = [];

export const reelsForEvent = (slug: string) => reels.filter((r) => r.event === slug);
