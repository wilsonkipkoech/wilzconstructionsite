"use client";

import Link from "next/link";

export default function ErrorPage({ reset }: { error: Error & { digest?: string }; reset: () => void }) {
  return <main className="mx-auto max-w-lg px-5 py-20 text-center">
    <h1 className="text-2xl font-bold">We couldn’t load this page</h1>
    <p className="mt-2 text-sm text-gray-600">Your data has not been changed. Try again, or return to the dashboard.</p>
    <div className="mt-5 flex justify-center gap-3"><button className="btn-primary" onClick={reset}>Try again</button><Link className="btn-secondary inline-flex items-center" href="/">Dashboard</Link></div>
  </main>;
}
