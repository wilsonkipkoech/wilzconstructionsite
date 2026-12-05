import Link from "next/link";
import { Hammer } from "lucide-react";
import { redirect } from "next/navigation";
import { getServerSession } from "next-auth";
import { authOptions } from "@/lib/auth";
import { LoginForm } from "./login-form";
import { registerAction } from "@/app/actions";

export const dynamic = "force-dynamic";

export default async function LoginPage({ searchParams }: { searchParams: Promise<{ error?: string; registered?: string }> }) {
  const session = await getServerSession(authOptions);
  if (session) redirect("/");
  const params = await searchParams;
  return <main className="grid min-h-screen lg:grid-cols-2">
    <section className="relative hidden flex-col justify-between overflow-hidden bg-sidebar p-12 text-white lg:flex">
      <div aria-hidden="true" className="absolute -right-32 -top-32 h-96 w-96 rounded-full bg-brand/20 blur-3xl" />
      <Link href="/login" className="relative flex items-center gap-3 text-xl font-black tracking-wide"><span className="grid h-10 w-10 place-items-center rounded-xl bg-brand"><Hammer size={20} aria-hidden="true" /></span>WILZ BUILD</Link>
      <div className="relative max-w-lg"><p className="mb-4 text-sm font-bold uppercase tracking-[0.2em] text-brand">Built for your build</p><h1 className="text-5xl font-bold leading-tight">Know where every shilling goes.</h1><p className="mt-5 text-lg text-sidebar-ink">Simple construction planning, cost tracking, and payment records for your home project.</p></div>
      <p className="relative text-sm text-sidebar-ink/70">Your project records stay in your configured MySQL database.</p>
    </section>
    <section className="flex items-center justify-center bg-bg px-5 py-10">
      <div className="card w-full max-w-md p-6 sm:p-8">
        <div className="mb-8 flex items-center gap-2 lg:hidden"><span className="grid h-9 w-9 place-items-center rounded-lg bg-brand text-white"><Hammer size={18} aria-hidden="true" /></span><p className="font-black text-ink">WILZ BUILD</p></div>
        <h2 className="text-2xl font-bold text-ink">Welcome back</h2><p className="mb-6 mt-1 text-sm text-muted">Sign in to manage your construction project.</p>
        {params.registered && <p role="status" className="mb-4 rounded-lg bg-success-soft p-3 text-sm text-success">Account created. You can now sign in.</p>}
        {params.error === "exists" && <p role="alert" className="mb-4 rounded-lg bg-danger-soft p-3 text-sm text-danger">An account with that email already exists.</p>}
        {params.error === "registration" && <p role="alert" className="mb-4 rounded-lg bg-danger-soft p-3 text-sm text-danger">Check your details. Passwords must be at least 10 characters.</p>}
        <LoginForm />
        <details className="mt-6 border-t border-line pt-5">
          <summary className="cursor-pointer text-center text-sm font-semibold text-brand-ink">Create a new account</summary>
          <form action={registerAction} className="mt-4 space-y-3">
            <label className="block text-sm font-medium text-ink">Your name<input className="form-control mt-1" name="name" required maxLength={120} /></label>
            <label className="block text-sm font-medium text-ink">Email<input className="form-control mt-1" name="email" type="email" required /></label>
            <label className="block text-sm font-medium text-ink">Password<input className="form-control mt-1" name="password" type="password" minLength={10} required /></label>
            <label className="block text-sm font-medium text-ink">Project name<input className="form-control mt-1" name="projectName" placeholder="e.g. Our family home" maxLength={160} required /></label>
            <button className="btn btn-secondary w-full">Create account</button>
          </form>
        </details>
        <p className="mt-5 text-xs leading-relaxed text-muted">By using this app, you store project, financial and optional supplier-contact data in the configured database. Exports may contain financial and supplier information; protect downloaded backup files.</p>
      </div>
    </section>
  </main>;
}
