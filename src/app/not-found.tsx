import Link from "next/link";

export default function NotFound() {
  return <main className="mx-auto max-w-lg px-5 py-20 text-center">
    <p className="text-sm font-bold uppercase tracking-widest text-[#a85312]">404</p>
    <h1 className="mt-2 text-2xl font-bold">Page not found</h1>
    <p className="mt-2 text-sm text-gray-600">This page may have moved or the address may be incorrect.</p>
    <Link className="btn-primary mt-5 inline-flex items-center" href="/">Return to dashboard</Link>
  </main>;
}
