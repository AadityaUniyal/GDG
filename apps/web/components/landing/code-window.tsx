"use client";

import { useEffect, useRef, useState } from "react";
import { cn } from "@gdg/ui/ui/cn";
import { reducedMotion } from "@gdg/ui/motion/prefs";

/**
 * An editor window that types out short snippets from the stacks the chapter teaches, one after
 * another. Decorative (aria-hidden): the hero copy carries the meaning.
 * Typing pauses while off-screen or in a background tab; under reduced motion the first snippet
 * is shown in full and nothing cycles. Syntax colours are the accessible -text shades.
 */
type Tok = [kind: "k" | "f" | "s" | "c" | "p", text: string];
type Snippet = { file: string; lines: Tok[][] };

const P = (t: string): Tok => ["p", t];
const SNIPPETS: Snippet[] = [
  {
    file: "community.ts",
    lines: [
      [["k", "const"], P(" you = "), ["k", "await"], P(" "), ["f", "join"], P("("), ["s", '"GDG on Campus GEU"'], P(");")],
      [P("you."), ["f", "learn"], P("("), ["s", '"Android"'], P(", "), ["s", '"Cloud"'], P(", "), ["s", '"AI"'], P(");")],
      [P("you."), ["f", "build"], P("()."), ["f", "ship"], P("();")],
      [["c", "// together"]],
    ],
  },
  {
    file: "Greeting.kt",
    lines: [
      [["k", "@Composable"]],
      [["k", "fun"], P(" "), ["f", "Greeting"], P("() {")],
      [P("  "), ["f", "Text"], P("("), ["s", '"Hello, GEU!"'], P(")")],
      [P("}")],
    ],
  },
  {
    file: "main.dart",
    lines: [
      [["k", "void"], P(" "), ["f", "main"], P("() => "), ["f", "runApp"], P("(")],
      [P("  "), ["k", "const"], P(" "), ["f", "MaterialApp"], P("(")],
      [P("    home: "), ["f", "Text"], P("("), ["s", "'Hi, Dehradun'"], P("),")],
      [P("  ),")],
      [P(");")],
    ],
  },
  {
    file: "gemini.py",
    lines: [
      [["k", "from"], P(" google "), ["k", "import"], P(" genai")],
      [P("client = genai."), ["f", "Client"], P("()")],
      [P("idea = client.models."), ["f", "generate_content"], P("(")],
      [P("  model="), ["s", '"gemini-2.5-flash"'], P(",")],
      [P("  contents="), ["s", '"Plan our hackathon"'], P(")")],
    ],
  },
];

const COLOR: Record<Tok[0], string> = {
  k: "text-g-blue-text",
  f: "text-g-red-text",
  s: "text-g-green-text",
  c: "text-ink-muted",
  p: "",
};
const lengthOf = (s: Snippet) => s.lines.reduce((n, l) => n + l.reduce((m, [, t]) => m + t.length, 0) + 1, 0);

/** The first `typed` characters of a snippet (newlines count as one), and the line the cursor sits on. */
function visiblePart(s: Snippet, typed: number): { lines: Tok[][]; cursorLine: number } {
  let left = typed;
  let cursorLine = s.lines.length - 1;
  const lines = s.lines.map((line, li) => {
    const out: Tok[] = [];
    for (const [kind, text] of line) {
      const shown = text.slice(0, Math.max(0, left));
      if (shown) out.push([kind, shown]);
      left -= text.length;
    }
    left -= 1; // newline
    if (left < 0 && cursorLine === s.lines.length - 1 && li < cursorLine) cursorLine = li;
    return out;
  });
  return { lines, cursorLine };
}

export function CodeWindow({ className }: { className?: string }) {
  const ref = useRef<HTMLDivElement>(null);
  const [index, setIndex] = useState(0);
  const [typed, setTyped] = useState(Number.POSITIVE_INFINITY); // full text until JS decides to animate

  useEffect(() => {
    const el = ref.current;
    if (!el || reducedMotion()) return;
    let visible = false;
    let timer = 0;
    let i = 0;
    let n = 0;
    let holdUntil = 0;

    const step = () => {
      timer = window.setTimeout(step, 34);
      if (!visible || document.hidden || performance.now() < holdUntil) return;
      const total = lengthOf(SNIPPETS[i]);
      if (n < total) {
        n += 1;
        setTyped(n);
        if (n === total) holdUntil = performance.now() + 2600; // let people read it
      } else {
        i = (i + 1) % SNIPPETS.length;
        n = 0;
        setIndex(i);
        setTyped(0);
      }
    };
    const io = new IntersectionObserver(([e]) => (visible = e.isIntersecting), { threshold: 0.2 });
    io.observe(el);
    // Show the first snippet fully, then start cycling after a beat.
    holdUntil = performance.now() + 2200;
    n = lengthOf(SNIPPETS[0]);
    timer = window.setTimeout(step, 34);
    return () => {
      io.disconnect();
      window.clearTimeout(timer);
    };
  }, []);

  const snippet = SNIPPETS[index];
  const { lines, cursorLine } = visiblePart(snippet, typed);

  return (
    <div
      ref={ref}
      aria-hidden="true"
      className={cn("overflow-hidden rounded-[var(--radius-tile)] border-2 border-ink bg-white shadow-hard-lg", className)}
    >
      <div className="flex items-center gap-2 border-b-2 border-ink bg-off-white px-4 py-2.5">
        <span className="size-3 rounded-full border-2 border-ink bg-g-red" />
        <span className="size-3 rounded-full border-2 border-ink bg-g-yellow" />
        <span className="size-3 rounded-full border-2 border-ink bg-g-green" />
        <span key={snippet.file} className="pop-in ml-3 rounded-full border-2 border-ink bg-white px-3 py-0.5 font-mono text-xs">
          {snippet.file}
        </span>
      </div>
      <pre className="min-h-[9.5rem] overflow-x-auto px-5 py-4 font-mono text-[13px] leading-6">
        <code>
          {lines.map((line, li) => (
            <span key={li} className="block whitespace-pre">
              <span className="mr-4 inline-block w-3 text-right text-ink-muted select-none">{li + 1}</span>
              {line.map(([kind, text], ti) => (
                <span key={ti} className={COLOR[kind]}>
                  {text}
                </span>
              ))}
              {li === cursorLine && <span className="ml-0.5 inline-block h-4 w-2 translate-y-0.5 animate-blink bg-ink" />}
            </span>
          ))}
        </code>
      </pre>
    </div>
  );
}
