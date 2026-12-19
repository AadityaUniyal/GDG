"use client";

import { useCallback, useEffect, useId, useRef, useState } from "react";
import { cn } from "@gdg/ui/ui/cn";
import { BuddyAvatar, type Mood } from "./buddy-avatar";
import { RichText } from "./rich-text";

type Msg = { id: number; role: "user" | "assistant"; content: string };

const NAME = "Byte";
const GREETING = `Hi! I'm **${NAME}** 👋, the GDG GEU buddy. Ask me what's coming up, how to register, or who runs the chapter.`;
const SUGGESTIONS = ["What's the next event?", "How do I register?", "Where's my ticket?", "Who are the organizers?", "Any hackathons?"];
const TEASER_KEY = "buddy-teaser-seen";

/** The "psst" bubble, in tune with the visitor's clock. Never claims an event exists: Byte answers that when asked. */
function teaserLine(hour: number) {
  if (hour >= 5 && hour < 12) return "Morning! Ask me what's on this week ☀️";
  if (hour >= 17 && hour < 22) return "Evening! Want to know what's coming up? 👀";
  if (hour >= 22 || hour < 5) return "Still coding this late? Ask me what's coming up 🌙";
  return "Psst! Ask me what's on this week 👀";
}

/** Opens the buddy from anywhere: `openBuddy("Any workshops?")`. */
export function openBuddy(question?: string) {
  window.dispatchEvent(new CustomEvent("buddy:open", { detail: { question } }));
}

/**
 * `phoneTabBar`: the page has a phone tab bar with its own Byte tab (GDG Pass). On phones the floating launcher
 * then only covers content (ticket cards, the QR), so it is hidden below `lg` and Byte lives in the tab bar.
 */
export function BuddyChat({ phoneTabBar = false }: { phoneTabBar?: boolean } = {}) {
  const [open, setOpen] = useState(false);
  const [mood, setMood] = useState<Mood>("idle");
  const [messages, setMessages] = useState<Msg[]>([{ id: 0, role: "assistant", content: GREETING }]);
  const [input, setInput] = useState("");
  const [busy, setBusy] = useState(false);
  const [mode, setMode] = useState<"ai" | "scripted" | null>(null);
  const [teaser, setTeaser] = useState<string | null>(null);

  const nextId = useRef(1);
  const abort = useRef<AbortController | null>(null);
  const moodTimer = useRef<ReturnType<typeof setTimeout>>(undefined);
  const logRef = useRef<HTMLDivElement>(null);
  const inputRef = useRef<HTMLTextAreaElement>(null);
  const launcherRef = useRef<HTMLButtonElement>(null);
  const titleId = useId();

  const flashMood = useCallback((m: Mood, ms = 1600) => {
    clearTimeout(moodTimer.current);
    setMood(m);
    moodTimer.current = setTimeout(() => setMood("idle"), ms);
  }, []);

  const send = useCallback(
    async (text: string) => {
      const q = text.trim().slice(0, 600);
      if (!q || busy) return;
      const user: Msg = { id: nextId.current++, role: "user", content: q };
      const reply: Msg = { id: nextId.current++, role: "assistant", content: "" };
      const history = [...messages, user];
      setMessages([...history, reply]);
      setInput("");
      setBusy(true);
      clearTimeout(moodTimer.current);
      setMood("thinking");

      const ctrl = new AbortController();
      abort.current = ctrl;
      try {
        const res = await fetch("/api/buddy", {
          method: "POST",
          headers: { "content-type": "application/json" },
          // The server only uses the last few turns; empty replies (failed or stopped) are skipped.
          body: JSON.stringify({
            messages: history
              .filter((m) => m.content.trim())
              .slice(-8)
              .map(({ role, content }) => ({ role, content: content.slice(0, 2_000) })),
          }),
          signal: ctrl.signal,
        });
        setMode(res.headers.get("x-buddy-mode") === "ai" ? "ai" : "scripted");
        if (!res.body) throw new Error("no body");
        const reader = res.body.pipeThrough(new TextDecoderStream()).getReader();
        let acc = "";
        for (;;) {
          const { value, done } = await reader.read();
          if (done) break;
          if (!acc) setMood("talking");
          acc += value;
          const now = acc;
          setMessages((m) => m.map((x) => (x.id === reply.id ? { ...x, content: now } : x)));
        }
        if (!res.ok) flashMood("oops", 2000);
        // A reply with a link gets Byte pointing at it; anything else, a happy bounce.
        else if (/\]\(\//.test(acc)) flashMood("point", 2400);
        else flashMood("happy");
      } catch (err) {
        if ((err as Error).name === "AbortError") return;
        setMessages((m) =>
          m.map((x) => (x.id === reply.id ? { ...x, content: "Oops, I couldn't connect just now. Check your internet and try again?" } : x)),
        );
        flashMood("oops", 2200);
      } finally {
        setBusy(false);
        abort.current = null;
      }
    },
    [busy, messages, flashMood],
  );

  // Open from other parts of the page (landing "Ask Byte" buttons).
  useEffect(() => {
    const onOpen = (e: Event) => {
      const q = (e as CustomEvent<{ question?: string }>).detail?.question;
      setOpen(true);
      setTeaser(null);
      if (q) void send(q);
    };
    window.addEventListener("buddy:open", onOpen);
    return () => window.removeEventListener("buddy:open", onOpen);
  }, [send]);

  // A one-time "psst" bubble per browser session, a few seconds after landing.
  useEffect(() => {
    if (sessionStorage.getItem(TEASER_KEY)) return;
    const show = setTimeout(() => {
      setTeaser(teaserLine(new Date().getHours()));
      sessionStorage.setItem(TEASER_KEY, "1");
    }, 5000);
    const hide = setTimeout(() => setTeaser(null), 14000);
    return () => {
      clearTimeout(show);
      clearTimeout(hide);
    };
  }, []);

  // Keep the newest message in view.
  useEffect(() => {
    const el = logRef.current;
    if (el) el.scrollTop = el.scrollHeight;
  }, [messages, open]);

  // Focus management + Escape to close.
  useEffect(() => {
    if (!open) return;
    inputRef.current?.focus();
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") setOpen(false);
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [open]);

  useEffect(() => () => abort.current?.abort(), []);

  const toggle = () => {
    setTeaser(null);
    setOpen((o) => {
      if (o) launcherRef.current?.focus();
      else flashMood("wave", 1800);
      return !o;
    });
  };

  const close = () => {
    setOpen(false);
    launcherRef.current?.focus();
  };

  const onlyGreeting = messages.length === 1;

  return (
    <>
      {open && (
        <div
          role="dialog"
          aria-modal="false"
          aria-labelledby={titleId}
          className="buddy-panel fixed inset-x-2 top-2 bottom-2 z-[60] flex flex-col overflow-hidden rounded-[1.75rem] border-2 border-ink bg-white shadow-hard-lg sm:inset-auto sm:right-5 sm:bottom-28 sm:h-[min(620px,calc(100dvh-9rem))] sm:w-[400px]"
        >
          {/* Header */}
          <div className="relative flex items-center gap-3 border-b-2 border-ink bg-g-blue-pastel px-4 py-3">
            <div aria-hidden="true" className="absolute inset-0 bg-dots opacity-70" />
            <div className="relative -my-2 shrink-0">
              <BuddyAvatar mood={mood} size={52} />
            </div>
            <div className="relative min-w-0 flex-1">
              <p id={titleId} className="text-lg leading-tight font-medium">
                {NAME}
              </p>
              <p className="flex items-center gap-1.5 text-xs text-ink-muted">
                <span aria-hidden="true" className={cn("size-2 rounded-full", busy ? "animate-pulse bg-g-yellow" : "bg-g-green")} />
                {busy ? "typing…" : mode === "ai" ? "AI buddy · powered by Amazon Nova" : "GDG GEU buddy · online"}
              </p>
            </div>
            <button
              type="button"
              onClick={close}
              aria-label={`Close chat with ${NAME}`}
              className="relative grid size-10 place-items-center rounded-full border-2 border-ink bg-white transition-transform hover:rotate-90"
            >
              <svg aria-hidden="true" viewBox="0 0 24 24" width={18} height={18} fill="none" stroke="currentColor" strokeWidth={2.5} strokeLinecap="round">
                <path d="M6 6l12 12M18 6L6 18" />
              </svg>
            </button>
          </div>

          {/* Messages */}
          <div ref={logRef} role="log" aria-live="polite" aria-relevant="additions" className="flex-1 space-y-3 overflow-y-auto overscroll-contain bg-off-white/60 px-4 py-4">
            {messages.map((m) => (
              <div key={m.id} className={cn("buddy-msg flex", m.role === "user" ? "justify-end" : "justify-start")}>
                <div
                  className={cn(
                    "max-w-[85%] rounded-2xl border-2 border-ink px-3.5 py-2.5 text-[15px] leading-relaxed",
                    m.role === "user" ? "rounded-br-md bg-ink text-white" : "rounded-bl-md bg-white",
                  )}
                >
                  {m.role === "assistant" && !m.content ? (
                    <span className="flex gap-1 py-1" aria-label={`${NAME} is typing`}>
                      {["bg-g-blue", "bg-g-red", "bg-g-yellow", "bg-g-green"].map((c, i) => (
                        <span key={c} className={cn("size-2 animate-bounce rounded-full", c)} style={{ animationDelay: `${i * 120}ms` }} />
                      ))}
                    </span>
                  ) : m.role === "assistant" ? (
                    <RichText text={m.content} />
                  ) : (
                    m.content
                  )}
                </div>
              </div>
            ))}
            {onlyGreeting && (
              <div className="flex flex-wrap gap-2 pt-1">
                {SUGGESTIONS.map((s, i) => (
                  <button
                    key={s}
                    type="button"
                    onClick={() => void send(s)}
                    className={cn(
                      "buddy-msg rounded-full border-2 border-ink px-3 py-1.5 text-sm font-medium transition-transform hover:-translate-y-0.5",
                      ["bg-g-blue-pastel", "bg-g-green-pastel", "bg-g-yellow-pastel", "bg-g-red-pastel"][i % 4],
                    )}
                    style={{ animationDelay: `${120 + i * 60}ms` }}
                  >
                    {s}
                  </button>
                ))}
              </div>
            )}
          </div>

          {/* Composer */}
          <form
            onSubmit={(e) => {
              e.preventDefault();
              void send(input);
            }}
            className="border-t-2 border-ink bg-white p-3"
          >
            <div className="flex items-end gap-2">
              <label htmlFor={`${titleId}-input`} className="sr-only">
                Message {NAME}
              </label>
              <textarea
                id={`${titleId}-input`}
                ref={inputRef}
                rows={1}
                value={input}
                maxLength={600}
                onChange={(e) => setInput(e.target.value)}
                onKeyDown={(e) => {
                  if (e.key === "Enter" && !e.shiftKey) {
                    e.preventDefault();
                    void send(input);
                  }
                }}
                placeholder="Ask about events, tickets, the team…"
                className="max-h-28 min-h-11 flex-1 resize-none rounded-2xl border-2 border-ink px-3.5 py-2.5 text-[15px] outline-none placeholder:text-ink-muted focus:border-g-blue"
              />
              <button
                type="submit"
                disabled={busy || !input.trim()}
                aria-label="Send message"
                className="grid size-11 shrink-0 place-items-center rounded-full border-2 border-ink bg-g-blue text-white transition-transform hover:-translate-y-0.5 disabled:opacity-40"
              >
                <svg aria-hidden="true" viewBox="0 0 24 24" width={20} height={20} fill="none" stroke="currentColor" strokeWidth={2.5} strokeLinecap="round" strokeLinejoin="round">
                  <path d="M5 12h14M13 6l6 6-6 6" />
                </svg>
              </button>
            </div>
            <p className="mt-2 text-center text-[11px] text-ink-muted">
              {NAME} can get things wrong. Check the event page before you go.
            </p>
          </form>
        </div>
      )}

      {/* Launcher */}
      <div className={cn("fixed right-4 z-[60] sm:right-5", phoneTabBar ? "max-lg:hidden lg:bottom-5" : "bottom-4 sm:bottom-5", open && "max-sm:hidden")}>
        {teaser && !open && (
          <button
            type="button"
            onClick={toggle}
            className="buddy-msg absolute right-2 bottom-[calc(100%+10px)] w-max max-w-[220px] rounded-2xl rounded-br-md border-2 border-ink bg-white px-3.5 py-2 text-left text-sm font-medium shadow-hard"
          >
            {teaser}
          </button>
        )}
        <button
          ref={launcherRef}
          type="button"
          onClick={toggle}
          aria-expanded={open}
          aria-label={open ? `Close chat with ${NAME}` : `Chat with ${NAME}, the GDG buddy`}
          className="group relative grid size-14 place-items-center rounded-full border-2 border-ink bg-g-yellow-ht shadow-hard transition-transform hover:-translate-y-1 active:translate-y-0 sm:size-20"
        >
          <span aria-hidden="true" className="absolute inset-1 rounded-full bg-dots opacity-60" />
          <span className="relative -mt-1 scale-[0.78] sm:scale-100">
            <BuddyAvatar mood={open ? "happy" : mood} size={50} />
          </span>
          {!open && (
            <span aria-hidden="true" className="absolute -top-1 -right-1 grid size-5 place-items-center sm:size-6 rounded-full border-2 border-ink bg-g-red text-xs font-bold text-white">
              ?
            </span>
          )}
        </button>
      </div>
    </>
  );
}
