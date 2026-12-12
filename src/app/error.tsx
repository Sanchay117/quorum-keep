"use client";

import Link from "next/link";

export default function GlobalError({
  error,
  reset,
}: {
  error: Error & { digest?: string };
  reset: () => void;
}) {
  return (
    <div className="flex min-h-screen items-center justify-center bg-[var(--ground)] px-4">
      <div className="card-paper max-w-md p-7 text-center">
        <div className="eyebrow text-[var(--accent)]">Runtime error</div>
        <h1 className="heading-section mt-2 text-[24px] text-[var(--ink)]">
          Could not render this fleet view
        </h1>
        <p className="mt-2 text-[13px] text-[var(--ink-muted)]">
          {error.message || "An unexpected error occurred while loading P-Chain data."}
        </p>
        <div className="mt-5 flex justify-center gap-2.5">
          <button
            type="button"
            onClick={reset}
            className="rounded-full bg-[var(--dark-panel)] px-4 py-2 text-[13px] font-medium text-white"
          >
            Try again
          </button>
          <Link
            href="/"
            className="rounded-full border border-[var(--hairline)] bg-[var(--surface)] px-4 py-2 text-[13px] font-medium text-[var(--ink)]"
          >
            Home
          </Link>
        </div>
      </div>
    </div>
  );
}
