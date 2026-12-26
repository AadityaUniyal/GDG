"use client";

/**
 * Hub 404 and error states (board 16 · edge states): Forky looks stuck and a short terminal says what happened, in git's
 * own words. Renders inside the hub layout, so the header and tabs stay; Forky shows on the open-source look only.
 */
import Link from "next/link";
import { useParams } from "next/navigation";
import type { ReactNode } from "react";
import { Forky } from "./forky";

export function HubTrouble({
  kind,
  title,
  children,
  command,
  output,
  action,
}: {
  kind: "lost" | "error";
  title: string;
  children: ReactNode;
  command: string;
  output: string;
  action?: ReactNode;
}) {
  const { slug } = useParams<{ slug: string }>();
  return (
    <section className="rise-in mx-auto max-w-2xl rounded-[var(--radius-tile)] border-2 border-ink bg-white p-6 shadow-hard sm:p-8">
      <div className="flex flex-col items-center gap-5 text-center sm:flex-row sm:items-start sm:text-left">
        <span className="hub-git-only shrink-0">
          <Forky mood={kind === "error" ? "ci-failed" : "stuck"} size={120} momentKey={`trouble-${kind}`} title={`Forky, feeling ${kind === "error" ? "the check failed" : "stuck"}`} />
        </span>
        <div className="min-w-0">
          <h2 className="text-2xl font-bold tracking-tight sm:text-3xl">{title}</h2>
          <p className="mt-2 leading-relaxed text-ink-muted">{children}</p>
        </div>
      </div>
      <pre className="mt-6 overflow-x-auto rounded-xl bg-ink px-4 py-3 text-left font-mono text-sm leading-relaxed text-white">
        <span className="text-g-green">$</span> {command}
        {"\n"}
        <span className={kind === "error" ? "text-g-red-pastel" : "text-white/80"}>{output}</span>
      </pre>
      <div className="mt-6 flex flex-wrap justify-center gap-3 sm:justify-start">
        {action}
        <Link
          href={`/e/${slug}`}
          className="inline-flex min-h-11 items-center rounded-full border-2 border-ink bg-white px-5 font-medium transition-colors duration-150 hover:bg-off-white"
        >
          Back to the hub home
        </Link>
      </div>
    </section>
  );
}
