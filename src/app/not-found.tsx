import Link from "next/link";

export default function NotFound() {
  return <main className="grid min-h-screen place-items-center px-5 py-20">
    <div className="card w-full max-w-lg p-8 text-center">
      <p className="text-sm font-bold uppercase tracking-widest text-brand-ink">404</p>
      <h1 className="mt-2 text-2xl font-bold text-ink">Page not found</h1>
      <p className="mt-2 text-sm text-muted">This page may have moved or the address may be incorrect.</p>
      <Link className="btn btn-primary mt-6" href="/">Return to dashboard</Link>
    </div>
  </main>;
}
