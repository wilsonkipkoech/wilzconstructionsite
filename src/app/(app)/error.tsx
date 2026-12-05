"use client";

import Link from "next/link";
import { AlertTriangle, RotateCcw } from "lucide-react";

/** Error boundary inside the app shell: navigation stays usable and no internal details are shown. */
export default function AppError({ reset }: { error: Error & { digest?: string }; reset: () => void }) {
  return <div className="card mx-auto mt-6 max-w-lg p-8 text-center" role="alert">
    <span className="mx-auto grid h-12 w-12 place-items-center rounded-full bg-danger-soft text-danger"><AlertTriangle size={22} aria-hidden="true" /></span>
    <h1 className="mt-4 text-xl font-semibold text-ink">We couldn&apos;t load this page</h1>
    <p className="mt-2 text-sm text-muted">Your data has not been changed. Try again, or return to the overview.</p>
    <div className="mt-6 flex flex-wrap justify-center gap-3"><button type="button" className="btn btn-primary" onClick={reset}><RotateCcw size={16} aria-hidden="true" />Try again</button><Link className="btn btn-secondary" href="/">Overview</Link></div>
  </div>;
}
