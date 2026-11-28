"use client";

import { AlertTriangle } from "lucide-react";

export default function Error({ error, reset }: { error: Error & { digest?: string }; reset: () => void }) {
  return (
    <div className="mx-auto mt-20 max-w-md rounded-lg border border-zinc-200 bg-white p-8 text-center shadow-sm">
      <AlertTriangle className="mx-auto mb-3 h-8 w-8 text-amber-500" />
      <h2 className="text-base font-semibold">Something went wrong</h2>
      <p className="mt-1 text-sm text-zinc-500">
        We couldn&apos;t load this page. {error.digest ? `Reference: ${error.digest}` : "Check the database connection and try again."}
      </p>
      <button onClick={reset} className="mt-5 rounded-md bg-indigo-600 px-3 py-1.5 text-sm font-medium text-white hover:bg-indigo-500">
        Try again
      </button>
    </div>
  );
}
