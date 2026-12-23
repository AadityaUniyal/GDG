"use client";

import { useState } from "react";
import { RichText } from "@gdg/ui/buddy/rich-text";
import { cn } from "@gdg/ui/ui/cn";

const SAMPLES = ["What's the next event?", "How do I get a certificate?", "Write my DSA homework", "Who are the organizers?"];

/**
 * Asks Byte one question through the real /api/buddy route (same as members), so organisers can
 * check answers after editing an event. Counts against the daily cap like any other question.
 */
export function TestConsole() {
  const [q, setQ] = useState("");
  const [reply, setReply] = useState("");
  const [mode, setMode] = useState<string | null>(null);
  const [ms, setMs] = useState<number | null>(null);
  const [busy, setBusy] = useState(false);

  async function ask(question: string) {
    if (!question.trim() || busy) return;
    setQ(question);
    setBusy(true);
    setReply("");
    setMode(null);
    const started = performance.now();
    try {
      const res = await fetch("/api/buddy", {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({ messages: [{ role: "user", content: question }] }),
      });
      setMode(res.headers.get("x-buddy-mode"));
      if (!res.body) {
        setReply(await res.text());
      } else {
        const reader = res.body.getReader();
        const dec = new TextDecoder();
        let text = "";
        for (;;) {
          const { done, value } = await reader.read();
          if (done) break;
          text += dec.decode(value, { stream: true });
          setReply(text);
        }
      }
    } catch {
      setReply("Couldn't reach /api/buddy.");
    } finally {
      setMs(Math.round(performance.now() - started));
      setBusy(false);
    }
  }

  return (
    <div>
      <form
        onSubmit={(e) => {
          e.preventDefault();
          void ask(q);
        }}
        className="flex gap-2"
      >
        <label htmlFor="byte-q" className="sr-only">Question</label>
        <input id="byte-q" value={q} onChange={(e) => setQ(e.target.value)} maxLength={600} placeholder="Ask Byte something a member would…" className="min-h-10 flex-1 rounded-lg border border-ink/20 px-3 text-sm" />
        <button type="submit" disabled={busy} className="min-h-10 rounded-lg bg-ink px-4 text-sm font-medium text-white disabled:opacity-50">
          {busy ? "Asking…" : "Ask"}
        </button>
      </form>
      <div className="mt-2 flex flex-wrap gap-1.5">
        {SAMPLES.map((s) => (
          <button key={s} type="button" onClick={() => void ask(s)} className="rounded-full border border-ink/15 px-2.5 py-1 text-xs font-medium hover:border-ink/40">
            {s}
          </button>
        ))}
      </div>
      {(reply || busy) && (
        <div className="mt-4 rounded-xl bg-off-white p-4">
          <div className="mb-2 flex flex-wrap gap-2 font-mono text-[11px] uppercase">
            {mode && <span className={cn("rounded px-1.5 py-0.5", mode === "ai" ? "bg-g-green-pastel text-g-green-text" : "bg-g-yellow-pastel text-g-yellow-text")}>{mode === "ai" ? "AI · Nova Lite" : "Scripted fallback"}</span>}
            {ms !== null && !busy && <span className="text-ink-muted">{ms} ms</span>}
          </div>
          <div className="text-sm leading-relaxed [&_a]:underline">{reply ? <RichText text={reply} /> : <span className="text-ink-muted">Thinking…</span>}</div>
        </div>
      )}
    </div>
  );
}
