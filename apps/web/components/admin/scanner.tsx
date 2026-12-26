"use client";

import { useCallback, useEffect, useRef, useState, useSyncExternalStore, useTransition } from "react";
import { createPortal } from "react-dom";
import { Button } from "@gdg/ui/ui/button";
import type { ScanResult } from "@gdg/core/modules/registrations";

type SearchHit = { id: string; name: string; email: string; status: string; checkedInAt: Date | null };
type SearchResult = { ok: true; results: SearchHit[] } | { ok: false; message: string };
/** What the result panel shows: a scan outcome, or a neutral note (e.g. "Check-in undone.") that mustn't look like an error. */
type Shown = ScanResult | { ok: false; message: string; info: true };

// Not yet in TypeScript's DOM lib.
type Detector = { detect(source: CanvasImageSource): Promise<{ rawValue: string }[]> };
declare global {
  interface Window {
    BarcodeDetector?: {
      new (opts: { formats: string[] }): Detector;
      getSupportedFormats(): Promise<string[]>;
    };
  }
}

const TONE: Record<string, { bg: string; title: (r: Extract<ScanResult, { ok: true }>) => string; hint?: string }> = {
  checked_in: { bg: "bg-g-green-pastel", title: (r) => `✓ Welcome, ${r.name ?? "attendee"}!` },
  already_checked_in: {
    bg: "bg-g-yellow-pastel",
    title: (r) => `⚠ ${r.name ?? "This ticket"} is already checked in`,
    hint: "Same person coming back in is fine. A different person with this QR is not.",
  },
  not_confirmed: {
    bg: "bg-g-red-pastel",
    title: (r) => `✕ ${r.name ?? "This person"} is ${r.status === "waitlisted" ? "on the waitlist" : "not registered (cancelled)"}`,
    hint: "Ask them to wait. Seat walk-ins only if the organiser allows it.",
  },
  wrong_event: { bg: "bg-g-red-pastel", title: (r) => `✕ Ticket is for a different event${r.name ? ` (${r.name})` : ""}` },
  not_found: { bg: "bg-g-red-pastel", title: () => "✕ Not a valid ticket", hint: "Try manual search by name or email." },
};

const noopSubscribe = () => () => {};

const timeFmt = new Intl.DateTimeFormat("en-IN", { hour: "2-digit", minute: "2-digit", hour12: false, timeZone: "Asia/Kolkata" });

export function Scanner({
  eventTitle,
  initialCheckedIn,
  confirmed,
  scan,
  manual,
  search,
  undo,
  door,
}: {
  /** Door mode: full-screen phone layout, camera starts by itself, screen kept awake. */
  door?: { exitHref: string };
  eventTitle: string;
  initialCheckedIn: number;
  confirmed: number;
  scan: (code: string) => Promise<ScanResult>;
  manual: (registrationId: string) => Promise<ScanResult>;
  search: (q: string) => Promise<SearchResult>;
  undo: (registrationId: string) => Promise<{ ok: boolean; message: string }>;
}) {
  const videoRef = useRef<HTMLVideoElement>(null);
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const streamRef = useRef<MediaStream | null>(null);
  const busyRef = useRef(false);
  const lastRef = useRef<{ code: string; at: number }>({ code: "", at: 0 });
  const wakeRef = useRef<{ release(): Promise<void> } | null>(null);

  const [camera, setCamera] = useState<"off" | "starting" | "on" | "error">("off");
  const [cameraError, setCameraError] = useState("");
  const [result, setResult] = useState<Shown | null>(null);
  const [count, setCount] = useState(initialCheckedIn);
  const [typed, setTyped] = useState("");
  const [query, setQuery] = useState("");
  const [hits, setHits] = useState<SearchHit[]>([]);
  const [pending, start] = useTransition();
  // True only in the browser (document.body exists), without a setState-in-effect.
  const mounted = useSyncExternalStore(noopSubscribe, () => true, () => false);

  const handle = useCallback(
    async (p: Promise<ScanResult>): Promise<ScanResult> => {
      busyRef.current = true;
      try {
        const r = await p;
        setResult(r);
        if (r.ok && r.outcome === "checked_in") {
          setCount((c) => c + 1);
          navigator.vibrate?.(80);
        } else if (r.ok) {
          navigator.vibrate?.([60, 60, 60]);
        }
        return r;
      } catch {
        const r = { ok: false as const, message: "Network problem. Check the connection and scan again." };
        setResult(r);
        return r;
      } finally {
        busyRef.current = false;
      }
    },
    [],
  );

  const onCode = useCallback(
    (code: string) => {
      const now = Date.now();
      if (busyRef.current) return;
      if (code === lastRef.current.code && now - lastRef.current.at < 4000) return; // same QR still in frame
      lastRef.current = { code, at: now };
      void handle(scan(code));
    },
    [handle, scan],
  );

  const stopCamera = useCallback(() => {
    streamRef.current?.getTracks().forEach((t) => t.stop());
    streamRef.current = null;
    void wakeRef.current?.release().catch(() => {});
    wakeRef.current = null;
    setCamera("off");
  }, []);

  const startCamera = useCallback(async () => {
    setCamera("starting");
    setCameraError("");
    try {
      const stream = await navigator.mediaDevices.getUserMedia({ video: { facingMode: { ideal: "environment" } }, audio: false });
      streamRef.current = stream;
      const video = videoRef.current!;
      video.srcObject = stream;
      await video.play();
      setCamera("on");
      // Keep the phone screen on while scanning at the door (not every browser supports it).
      try {
        const nav = navigator as Navigator & { wakeLock?: { request(type: "screen"): Promise<{ release(): Promise<void> }> } };
        wakeRef.current = (await nav.wakeLock?.request("screen")) ?? null;
      } catch {
        /* no wake lock: fine */
      }

      let detector: Detector | null = null;
      if (window.BarcodeDetector && (await window.BarcodeDetector.getSupportedFormats()).includes("qr_code")) {
        detector = new window.BarcodeDetector({ formats: ["qr_code"] });
      }
      const jsQR = detector ? null : (await import("jsqr")).default;

      let lastTick = 0;
      const tick = async (t: number) => {
        if (!streamRef.current) return;
        if (t - lastTick > 120 && video.readyState >= 2 && !busyRef.current) {
          lastTick = t;
          try {
            if (detector) {
              const codes = await detector.detect(video);
              if (codes[0]?.rawValue) onCode(codes[0].rawValue);
            } else if (jsQR) {
              const canvas = canvasRef.current!;
              const scale = Math.min(1, 640 / video.videoWidth);
              canvas.width = Math.round(video.videoWidth * scale);
              canvas.height = Math.round(video.videoHeight * scale);
              const ctx = canvas.getContext("2d", { willReadFrequently: true })!;
              ctx.drawImage(video, 0, 0, canvas.width, canvas.height);
              const img = ctx.getImageData(0, 0, canvas.width, canvas.height);
              const code = jsQR(img.data, img.width, img.height, { inversionAttempts: "dontInvert" });
              if (code?.data) onCode(code.data);
            }
          } catch {
            /* a bad frame; keep going */
          }
        }
        requestAnimationFrame(tick);
      };
      requestAnimationFrame(tick);
    } catch (err) {
      setCamera("error");
      setCameraError(
        err instanceof DOMException && err.name === "NotAllowedError"
          ? "Camera permission was denied. Allow it in the browser's site settings, or use manual entry below."
          : "Couldn't start the camera. The page must be on https (or localhost). Use manual entry below.",
      );
    }
  }, [onCode]);

  useEffect(() => stopCamera, [stopCamera]);

  // Door mode starts the camera straight away; the volunteer shouldn't have to find a button.
  useEffect(() => {
    if (!door || !mounted) return;
    // Deferred so the camera starts after the portal's <video> is in the page (and setState isn't called inside the effect body).
    const t = setTimeout(() => void startCamera(), 0);
    return () => clearTimeout(t);
  }, [door, mounted, startCamera]);

  // In door mode, clear a green result after a few seconds so the next person sees a fresh screen.
  useEffect(() => {
    if (!door || !result?.ok || result.outcome !== "checked_in") return;
    // Long enough to tap Undo after a mistaken scan.
    const t = setTimeout(() => setResult(null), 7000);
    return () => clearTimeout(t);
  }, [door, result]);

  useEffect(() => {
    if (query.trim().length < 2) return;
    // Responses can land out of order; once the query changes, this one's answer is stale and must not overwrite newer hits.
    let stale = false;
    const t = setTimeout(async () => {
      const res = await search(query);
      if (res.ok && !stale) setHits(res.results);
    }, 250);
    return () => {
      stale = true;
      clearTimeout(t);
    };
  }, [query, search]);

  const tone = result?.ok ? TONE[result.outcome] : null;
  const failed = result !== null && !result.ok && !("info" in result);

  // Undo's answer is shown either way: neutral when it worked, red when it didn't.
  const undoCheckIn = (registrationId: string) =>
    start(async () => {
      const r = await undo(registrationId);
      if (r.ok) setCount((c) => Math.max(0, c - 1));
      setResult(r.ok ? { ok: false, message: r.message, info: true } : { ok: false, message: r.message });
    });

  // Only mark the row once the server says this check-in happened; otherwise the result panel explains why not.
  const manualCheckIn = (registrationId: string) =>
    start(async () => {
      const r = await handle(manual(registrationId));
      if (r.ok && r.outcome === "checked_in") {
        setHits((prev) => prev.map((x) => (x.id === registrationId ? { ...x, checkedInAt: new Date() } : x)));
      }
    });

  if (door) {
    // Portalled to <body>: the Console's work surface establishes a containing block, which would trap a fixed overlay inside it.
    if (!mounted) return <div className="fixed inset-0 z-50 bg-ink" aria-busy="true" />;
    return createPortal(
      <div className="fixed inset-0 z-[60] flex flex-col overflow-y-auto bg-ink text-white">
        <header className="flex items-center justify-between gap-3 px-4 pt-[max(0.75rem,env(safe-area-inset-top))] pb-3">
          <div className="min-w-0">
            <p className="truncate font-medium">{eventTitle}</p>
            <p className="font-mono text-sm text-white/70">
              <span className="text-2xl font-medium text-white tabular-nums">{count}</span> / {confirmed} in
            </p>
          </div>
          <a href={door.exitHref} className="min-h-11 shrink-0 rounded-full border-2 border-white/40 px-4 py-2 text-sm font-medium">
            Exit
          </a>
        </header>

        <div className="relative mx-4 aspect-square max-h-[55dvh] overflow-hidden rounded-3xl border-2 border-white/30 bg-black sm:mx-auto sm:w-[28rem]">
          <video ref={videoRef} playsInline muted className="size-full object-cover" aria-label={`Camera view for scanning ${eventTitle} tickets`} />
          {camera !== "on" && (
            <div className="absolute inset-0 grid place-items-center gap-4 p-6 text-center">
              <p>{camera === "error" ? cameraError : camera === "starting" ? "Starting camera…" : "Camera is off."}</p>
              {camera !== "starting" && (
                <button type="button" onClick={startCamera} className="min-h-12 rounded-full bg-white px-6 font-medium text-ink">
                  Start camera
                </button>
              )}
            </div>
          )}
          {camera === "on" && <div aria-hidden className="pointer-events-none absolute inset-[12%] rounded-3xl border-4 border-white/80" />}
        </div>
        <canvas ref={canvasRef} hidden />

        <section
          aria-live="assertive"
          aria-atomic="true"
          className={`mx-4 mt-4 min-h-28 rounded-3xl border-2 border-ink p-5 text-ink sm:mx-auto sm:w-[28rem] ${tone?.bg ?? (failed ? "bg-g-red-pastel" : "bg-white/10 text-white")}`}
        >
          {!result && <p className="text-lg">Point the camera at a ticket QR.</p>}
          {result && !result.ok && <p className="text-xl font-medium">{result.message}</p>}
          {result?.ok && tone && (
            <>
              <p className="text-2xl font-medium">{tone.title(result)}</p>
              {result.outcome === "already_checked_in" && result.checkedInAt && (
                <p className="mt-1">First checked in at {timeFmt.format(new Date(result.checkedInAt))}.</p>
              )}
              {tone.hint && <p className="mt-2 text-sm">{tone.hint}</p>}
              {result.outcome === "checked_in" && result.registrationId && (
                <button
                  type="button"
                  className="mt-2 min-h-11 text-sm underline underline-offset-4"
                  disabled={pending}
                  onClick={() => undoCheckIn(result.registrationId!)}
                >
                  Undo (scanned by mistake)
                </button>
              )}
            </>
          )}
        </section>

        <details className="mx-4 mt-4 mb-[max(1rem,env(safe-area-inset-bottom))] rounded-3xl bg-white p-4 text-ink sm:mx-auto sm:w-[28rem]">
          <summary className="min-h-11 cursor-pointer content-center font-medium">No QR? Type a code or search a name</summary>
          <form
            className="mt-3 flex gap-2"
            onSubmit={(e) => {
              e.preventDefault();
              if (typed.trim())
                start(async () => {
                  await handle(scan(typed));
                });
            }}
          >
            <label htmlFor="door-code" className="sr-only">Ticket code</label>
            <input id="door-code" value={typed} onChange={(e) => setTyped(e.target.value)} autoComplete="off" className="min-h-11 w-full rounded-xl border-2 border-ink px-3 font-mono uppercase" placeholder="Ticket code" />
            <Button type="submit" disabled={pending}>Check</Button>
          </form>
          <label htmlFor="door-who" className="sr-only">Name or email</label>
          <input
            id="door-who"
            value={query}
            onChange={(e) => {
              setQuery(e.target.value);
              if (e.target.value.trim().length < 2) setHits([]);
            }}
            className="mt-3 min-h-11 w-full rounded-xl border-2 border-ink px-3"
            placeholder="Name or email…"
            autoComplete="off"
          />
          <ul className="mt-2 divide-y-2 divide-off-white">
            {hits.map((h) => (
              <li key={h.id} className="flex items-center justify-between gap-2 py-2">
                <div className="min-w-0">
                  <p className="truncate font-medium">{h.name}</p>
                  <p className="truncate text-xs text-ink-muted">{h.checkedInAt ? "checked in" : h.status}</p>
                </div>
                {h.status === "confirmed" && !h.checkedInAt && (
                  <Button
                    variant="secondary"
                    disabled={pending}
                    onClick={() => manualCheckIn(h.id)}
                  >
                    Check in
                  </Button>
                )}
              </li>
            ))}
          </ul>
        </details>
      </div>,
      document.body,
    );
  }

  return (
    <div className="grid gap-6 lg:grid-cols-[minmax(0,1fr)_24rem]">
      <section aria-label="Camera">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <p className="font-mono text-sm uppercase">
            Checked in <span className="text-2xl font-medium tabular-nums">{count}</span> / {confirmed}
          </p>
          {camera === "on" ? (
            <Button variant="secondary" onClick={stopCamera}>Stop camera</Button>
          ) : (
            <Button onClick={startCamera} disabled={camera === "starting"}>
              {camera === "starting" ? "Starting…" : "Start scanning"}
            </Button>
          )}
        </div>
        <div className="relative mt-4 aspect-[4/3] overflow-hidden rounded-[var(--radius-card)] border-2 border-ink bg-ink">
          <video ref={videoRef} playsInline muted className="size-full object-cover" aria-label={`Camera view for scanning ${eventTitle} tickets`} />
          {camera !== "on" && (
            <p className="absolute inset-0 grid place-items-center p-6 text-center text-white">
              {camera === "error" ? cameraError : "Tap “Start scanning” and point the camera at a ticket QR."}
            </p>
          )}
          {camera === "on" && <div aria-hidden className="pointer-events-none absolute inset-[15%] rounded-3xl border-4 border-white/80" />}
        </div>
        <canvas ref={canvasRef} hidden />
      </section>

      <div className="space-y-6">
        <section aria-live="assertive" aria-atomic="true" className={`min-h-36 rounded-[var(--radius-tile)] border-2 border-ink p-5 ${tone?.bg ?? (failed ? "bg-g-red-pastel" : "bg-off-white")}`}>
          {!result && <p className="text-ink-muted">Scan results appear here.</p>}
          {result && !result.ok && <p className="text-xl font-medium">{result.message}</p>}
          {result?.ok && tone && (
            <>
              <p className="text-2xl font-medium">{tone.title(result)}</p>
              {result.outcome === "already_checked_in" && result.checkedInAt && (
                <p className="mt-1">First checked in at {timeFmt.format(new Date(result.checkedInAt))}.</p>
              )}
              {tone.hint && <p className="mt-2 text-sm">{tone.hint}</p>}
              {result.outcome === "checked_in" && result.registrationId && (
                <button
                  type="button"
                  className="mt-3 min-h-11 text-sm underline underline-offset-4"
                  disabled={pending}
                  onClick={() => undoCheckIn(result.registrationId!)}
                >
                  Undo (scanned by mistake)
                </button>
              )}
            </>
          )}
        </section>

        <section aria-labelledby="manual-h" className="console-card rounded-[var(--radius-tile)] border-2 border-ink bg-white p-5">
          <h2 id="manual-h" className="font-medium">Ticket code</h2>
          <form
            className="mt-2 flex gap-2"
            onSubmit={(e) => {
              e.preventDefault();
              if (typed.trim())
                start(async () => {
                  await handle(scan(typed));
                });
            }}
          >
            <label htmlFor="code" className="sr-only">Ticket code</label>
            <input id="code" value={typed} onChange={(e) => setTyped(e.target.value)} autoComplete="off" className="min-h-11 w-full rounded-xl border-2 border-ink px-3 font-mono uppercase" placeholder="26-character code" />
            <Button type="submit" disabled={pending}>Check</Button>
          </form>
        </section>

        <section aria-labelledby="search-h" className="console-card rounded-[var(--radius-tile)] border-2 border-ink bg-white p-5">
          <h2 id="search-h" className="font-medium">Find by name or email</h2>
          <label htmlFor="who" className="sr-only">Name or email</label>
          <input id="who" value={query} onChange={(e) => {
              setQuery(e.target.value);
              if (e.target.value.trim().length < 2) setHits([]);
            }} className="mt-2 min-h-11 w-full rounded-xl border-2 border-ink px-3" placeholder="Start typing…" autoComplete="off" />
          <ul className="mt-3 divide-y-2 divide-off-white">
            {hits.map((h) => (
              <li key={h.id} className="flex items-center justify-between gap-2 py-2">
                <div className="min-w-0">
                  <p className="truncate font-medium">{h.name}</p>
                  <p className="truncate text-xs text-ink-muted">{h.email} · {h.checkedInAt ? "checked in" : h.status}</p>
                </div>
                {h.status === "confirmed" && !h.checkedInAt && (
                  <Button
                    variant="secondary"
                    disabled={pending}
                    onClick={() => manualCheckIn(h.id)}
                  >
                    Check in
                  </Button>
                )}
              </li>
            ))}
          </ul>
        </section>
      </div>
    </div>
  );
}
