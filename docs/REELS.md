# Event clips ("From the room")

Short, muted clips from chapter events play in two places:

- **Home page:** a full-width band after "Next up", with up to three clips side by side (one on phones).
- **Event page:** a "Recap" block for clips tagged with that event's slug.

Nothing shows until `apps/web/content/reels.ts` has entries.

## Where the footage comes from

Use video the chapter owns:

1. **Best:** the original phone recordings from the event (full quality, no Instagram overlays).
2. **Otherwise:** the chapter account's own export. In Instagram: Accounts Center → Your information and
   permissions → Download your information → choose the @gdg.geu account → Content → Reels/Posts, format
   "Media quality: High". The export is a ZIP with the original MP4s.

Don't download other accounts' posts. Before a clip goes on the site, check that the people in it were fine
with being filmed for chapter channels (the same rule as for Instagram). Pick moments that show the room,
not one person's face up close.

## Adding a clip

Install ffmpeg once (Windows: `winget install Gyan.FFmpeg`, then open a new terminal), then:

```sh
npm run reel -- "C:\path\to\video.mp4" devfest-2025-stage --start 00:00:04 --length 10 --caption "DevFest 2025" --event devfest-2025 --instagram https://www.instagram.com/reel/XXXX/
```

This writes `apps/web/public/reels/devfest-2025-stage.mp4` and `.jpg` and prints the entry to paste into
`reels.ts`. Commit the two files and the entry, then deploy.

- Vertical (9:16) footage fits best: tiles are tall.
- Keep clips 6 to 12 seconds and each MP4 under 3 MB. The script warns above that.
- Three to six clips is plenty. They're in git, so don't keep replacing them with new large files.

## How it behaves

- Plays muted and only while on screen; nothing downloads until the band scrolls into view.
- Under "reduce motion" or Data Saver it shows still frames and a Play button instead.
- A Pause button is always on the band (WCAG 2.2.2).
- Each clip's caption links to the Instagram post when `instagram` is set.
