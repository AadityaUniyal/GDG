import Link from "next/link";

export default function NotFound() {
  return (
    <main id="main" className="mx-auto max-w-3xl flex-1 px-4 py-24 text-center sm:px-6">
      <p className="font-mono text-sm uppercase tracking-wide text-ink-muted">404</p>
      <h1 className="mt-2 text-4xl font-medium">We couldn&apos;t find that page</h1>
      <Link href="/" className="mt-6 inline-block underline underline-offset-4">
        Back to home
      </Link>
    </main>
  );
}
