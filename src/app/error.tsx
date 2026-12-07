"use client";

import { useEffect } from "react";
import Link from "next/link";

export default function ErrorPage({
  error,
  reset
}: {
  error: Error & { digest?: string };
  reset: () => void;
}) {
  useEffect(() => {
    console.error("StudyTube route error:", error);
  }, [error]);

  return (
    <main className="grid-bg flex min-h-screen items-center justify-center px-5 py-12 text-white">
      <section className="glass w-full max-w-lg rounded-3xl p-8 text-center">
        <p className="text-xs font-semibold uppercase tracking-[.2em] text-rose-300">Something went wrong</p>
        <h1 className="mt-3 text-2xl font-bold">This page could not load</h1>
        <p className="mt-3 text-sm leading-6 text-slate-400">
          Your saved study progress is not being deleted. Try loading this page again.
        </p>
        {error.digest && <p className="mt-3 text-xs text-slate-600">Reference: {error.digest}</p>}
        <div className="mt-7 flex flex-wrap justify-center gap-3">
          <button onClick={() => reset()} className="rounded-xl bg-violet-500 px-5 py-3 text-sm font-semibold hover:bg-violet-400">
            Try again
          </button>
          <Link href="/dashboard" className="rounded-xl border border-white/10 px-5 py-3 text-sm font-semibold text-slate-200 hover:bg-white/5">
            Back to dashboard
          </Link>
        </div>
      </section>
    </main>
  );
}
