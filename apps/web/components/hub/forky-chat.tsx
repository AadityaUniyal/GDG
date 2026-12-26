"use client";

/**
 * Ask Forky: the hub's chat panel (git skin, people inside the hub only). Posts to /api/hub/[slug]/forky, which streams
 * plain text and says in `x-forky-mode` whether Gemini or the script answered.
 *
 * Forky's mood follows the chat: listening while you type, reading while it waits for the first words, typing while
 * the answer streams in, stuck when something failed, happy otherwise. Only the panel's Forky loops, and only while
 * it is busy (one loop on screen). The conversation lives in this component, so it survives moving between hub tabs
 * (the layout stays mounted) and is gone on reload: nothing is stored.
 */
import { useCallback, useEffect, useId, useRef, useState } from "react";
import { RichText } from "@gdg/ui/buddy/rich-text";
import { cn } from "@gdg/ui/ui/cn";
import { Forky, type ForkyMood } from "./forky";

type Msg = { id: number; role: "user" | "assistant"; content: string };

const GREETING =
  "Hi! I'm **Forky**. Ask me what's on today, which tasks are open, or how to open your first pull request. I can't see your points or submissions, but I can point you to them.";
const SUGGESTIONS = ["What's on today?", "Which tasks are open?", "How do I open my first PR?", "Help with a merge conflict"];
const OPEN_EVENT = "forky:open";

/** Opens Forky's chat from anywhere in the hub, optionally asking a question straight away. */
export function openForky(question?: string) {
  window.dispatchEvent(new CustomEvent(OPEN_EVENT, { detail: { question } }));
}

/** The header Forky, as a button that opens the chat. */
export function ForkyLauncher({ size = 48, className }: { size?: number; className?: string }) {
  return (
    <button
      type="button"
      onClick={() => openForky()}
      aria-label="Ask Forky, the event's helper"
      title="Ask Forky"
      className={cn("group relative shrink-0 rounded-full focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-ink", className)}
    >
      <Forky pose="head" size={size} />
      <span
        aria-hidden
        className="absolute -top-1 -right-1.5 grid size-5 place-items-center rounded-full border-2 border-ink bg-g-yellow text-[11px] leading-none font-bold transition-transform duration-[var(--motion-quick,150ms)] group-hover:-translate-y-0.5"
      >
        ?
      </span>
    </button>
  );
}

/** A small "Ask Forky" pill, for the compact sticky bar. */
export function AskForkyPill({ className }: { className?: string }) {
  return (
    <button
      type="button"
      onClick={() => openForky()}
      className={cn("inline-flex min-h-8 shrink-0 items-center gap-1.5 rounded-full border-2 border-ink bg-white px-3 text-sm font-medium hover:bg-off-white", className)}
    >
      <span aria-hidden className="grid size-4 place-items-center rounded-full bg-g-yellow text-[10px] font-bold">?</span>
      Ask Forky
    </button>
  );
}

export function ForkyChat({ slug, ai }: { slug: string; ai: boolean }) {
  const base = `/e/${slug}`;
  const [open, setOpen] = useState(false);
  const [messages, setMessages] = useState<Msg[]>([{ id: 0, role: "assistant", content: GREETING }]);
  const [input, setInput] = useState("");
  const [phase, setPhase] = useState<"idle" | "waiting" | "streaming">("idle");
  const [failed, setFailed] = useState(false);
  const [mode, setMode] = useState<"ai" | "scripted" | null>(null);

  const nextId = useRef(1);
  const abort = useRef<AbortController | null>(null);
  const logRef = useRef<HTMLDivElement>(null);
  const inputRef = useRef<HTMLTextAreaElement>(null);
  const returnFocus = useRef<HTMLElement | null>(null);
  const titleId = useId();
  const busy = phase !== "idle";

  const send = useCallback(
    async (text: string) => {
      const q = text.trim().slice(0, 600);
      if (!q || busy) return;
      const user: Msg = { id: nextId.current++, role: "user", content: q };
      const reply: Msg = { id: nextId.current++, role: "assistant", content: "" };
      const history = [...messages, user];
      setMessages([...history, reply]);
      setInput("");
      setFailed(false);
      setPhase("waiting");

      const ctrl = new AbortController();
      abort.current = ctrl;
      try {
        const res = await fetch(`/api/hub/${encodeURIComponent(slug)}/forky`, {
          method: "POST",
          headers: { "content-type": "application/json" },
          // The greeting isn't sent; the server keeps only the last few turns anyway.
          body: JSON.stringify({
            messages: history
              .filter((m) => m.id !== 0 && m.content.trim())
              .slice(-8)
              .map(({ role, content }) => ({ role, content: content.slice(0, 2_000) })),
          }),
          signal: ctrl.signal,
        });
        setMode(res.headers.get("x-forky-mode") === "ai" ? "ai" : "scripted");
        if (!res.body) throw new Error("no body");
        const reader = res.body.pipeThrough(new TextDecoderStream()).getReader();
        let acc = "";
        for (;;) {
          const { value, done } = await reader.read();
          if (done) break;
          if (!acc) setPhase("streaming");
          acc += value;
          const now = acc;
          setMessages((m) => m.map((x) => (x.id === reply.id ? { ...x, content: now } : x)));
        }
        if (!res.ok) setFailed(true);
      } catch (err) {
        if ((err as Error).name === "AbortError") return;
        setMessages((m) => m.map((x) => (x.id === reply.id ? { ...x, content: "I couldn't connect just now. Check your internet and try again?" } : x)));
        setFailed(true);
      } finally {
        setPhase("idle");
        abort.current = null;
      }
    },
    [busy, messages, slug],
  );

  // Opened by the header Forky, the sticky bar pill, or openForky("…") from a page.
  useEffect(() => {
    const onOpen = (e: Event) => {
      returnFocus.current = document.activeElement instanceof HTMLElement ? document.activeElement : null;
      setOpen(true);
      const q = (e as CustomEvent<{ question?: string }>).detail?.question;
      if (q) void send(q);
    };
    window.addEventListener(OPEN_EVENT, onOpen);
    return () => window.removeEventListener(OPEN_EVENT, onOpen);
  }, [send]);

  // Keep the newest message in view.
  useEffect(() => {
    const el = logRef.current;
    if (el) el.scrollTop = el.scrollHeight;
  }, [messages, open]);

  const close = useCallback(() => {
    setOpen(false);
    returnFocus.current?.focus();
  }, []);

  // Focus the box on open; Escape closes and returns focus to whatever opened the panel.
  useEffect(() => {
    if (!open) return;
    inputRef.current?.focus();
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") close();
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [open, close]);

  useEffect(() => () => abort.current?.abort(), []);

  if (!open) return null;

  const mood: ForkyMood = failed ? "stuck" : phase === "waiting" ? "reading" : phase === "streaming" ? "typing" : input.trim() ? "listening" : "happy";
  const onlyGreeting = messages.length === 1;

  return (
    <div
      role="dialog"
      aria-modal="false"
      aria-labelledby={titleId}
      className="forky-panel fixed inset-x-2 top-2 bottom-2 z-[60] flex flex-col overflow-hidden rounded-[1.75rem] border-2 border-ink bg-white shadow-[5px_5px_0_0_var(--color-ink)] sm:inset-auto sm:right-5 sm:bottom-5 sm:h-[min(620px,calc(100dvh-2.5rem))] sm:w-[400px]"
    >
      <div className="flex items-center gap-3 border-b-2 border-ink bg-g-green-pastel px-4 py-2.5">
        <div className="-my-1 shrink-0">
          <Forky mood={mood} size={56} loop={busy} hello={false} />
        </div>
        <div className="min-w-0 flex-1">
          <p id={titleId} className="text-lg leading-tight font-bold tracking-tight">
            Forky
          </p>
          <p className="flex items-center gap-1.5 text-xs text-ink-muted">
            <span aria-hidden className={cn("size-2 rounded-full", busy ? "bg-g-yellow" : failed ? "bg-g-red" : "bg-g-green")} />
            {busy ? "typing…" : mode === "scripted" && ai ? "Quick answers for now" : ai ? "Event helper · Gemini" : "Event helper"}
          </p>
        </div>
        <button
          type="button"
          onClick={close}
          aria-label="Close chat with Forky"
          className="grid size-10 place-items-center rounded-full border-2 border-ink bg-white hover:bg-off-white"
        >
          <svg aria-hidden viewBox="0 0 24 24" width={18} height={18} fill="none" stroke="currentColor" strokeWidth={2.5} strokeLinecap="round">
            <path d="M6 6l12 12M18 6L6 18" />
          </svg>
        </button>
      </div>

      <div ref={logRef} role="log" aria-live="polite" aria-relevant="additions" className="flex-1 space-y-3 overflow-y-auto overscroll-contain px-4 py-4">
        {messages.map((m) => (
          <div key={m.id} className={cn("flex", m.role === "user" ? "justify-end" : "justify-start")}>
            <div
              className={cn(
                "max-w-[85%] rounded-2xl border-2 border-ink px-3.5 py-2.5 text-[15px] leading-relaxed break-words",
                m.role === "user" ? "rounded-br-md bg-ink text-white" : "rounded-bl-md bg-white",
              )}
            >
              {m.role === "assistant" && !m.content ? (
                <span className="flex gap-1 py-1" aria-label="Forky is typing">
                  {["bg-g-blue", "bg-g-red", "bg-g-yellow", "bg-g-green"].map((c, i) => (
                    <span key={c} className={cn("size-2 animate-bounce rounded-full motion-reduce:animate-none", c)} style={{ animationDelay: `${i * 120}ms` }} />
                  ))}
                </span>
              ) : m.role === "assistant" ? (
                <RichText text={m.content} hubBase={base} />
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
                  "rounded-full border-2 border-ink px-3 py-1.5 text-sm font-medium transition-transform duration-[var(--motion-quick,150ms)] hover:-translate-y-0.5",
                  ["bg-g-blue-pastel", "bg-g-green-pastel", "bg-g-yellow-pastel", "bg-g-red-pastel"][i % 4],
                )}
              >
                {s}
              </button>
            ))}
          </div>
        )}
      </div>

      <form
        onSubmit={(e) => {
          e.preventDefault();
          void send(input);
        }}
        className="border-t-2 border-ink bg-white p-3"
      >
        <div className="flex items-end gap-2">
          <label htmlFor={`${titleId}-input`} className="sr-only">
            Message Forky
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
            placeholder="Ask about sessions, tasks, git…"
            className="max-h-28 min-h-11 flex-1 resize-none rounded-2xl border-2 border-ink bg-white px-3.5 py-2.5 text-[15px] outline-none placeholder:text-ink-muted focus:border-g-green"
          />
          <button
            type="submit"
            disabled={busy || !input.trim()}
            aria-label="Send message"
            className="grid size-11 shrink-0 place-items-center rounded-full border-2 border-ink bg-ink text-white transition-transform duration-[var(--motion-quick,150ms)] hover:-translate-y-0.5 disabled:opacity-40"
          >
            <svg aria-hidden viewBox="0 0 24 24" width={20} height={20} fill="none" stroke="currentColor" strokeWidth={2.5} strokeLinecap="round" strokeLinejoin="round">
              <path d="M5 12h14M13 6l6 6-6 6" />
            </svg>
          </button>
        </div>
        <p className="mt-2 text-center text-[11px] leading-snug text-ink-muted">
          {ai
            ? "Forky runs on Google's free Gemini tier: Google may review chats, so don't share personal details. It can get things wrong."
            : "Forky gives quick answers from this hub. It can get things wrong; check the page it links to."}
        </p>
      </form>
    </div>
  );
}
