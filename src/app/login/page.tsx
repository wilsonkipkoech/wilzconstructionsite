import Link from "next/link";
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
    <section className="hidden flex-col justify-between bg-[#202a31] p-12 text-white lg:flex">
      <Link href="/login" className="text-xl font-black tracking-wide">WILZ BUILD</Link>
      <div className="max-w-lg"><p className="mb-4 text-sm font-bold uppercase tracking-[0.2em] text-[#f3a55d]">Built for your build</p><h1 className="text-5xl font-bold leading-tight">Know where every shilling goes.</h1><p className="mt-5 text-lg text-slate-300">Simple construction planning, cost tracking, and payment records for your home project.</p></div>
      <p className="text-sm text-slate-400">Your project records stay in your configured MySQL database.</p>
    </section>
    <section className="flex items-center justify-center px-5 py-10">
      <div className="w-full max-w-md">
        <div className="mb-8 lg:hidden"><p className="font-black">WILZ BUILD</p></div>
        <h2 className="text-2xl font-bold">Welcome back</h2><p className="mb-6 mt-1 text-sm text-gray-600">Sign in to manage your construction project.</p>
        {params.registered && <p role="status" className="mb-4 rounded-lg bg-green-50 p-3 text-sm text-green-800">Account created. You can now sign in.</p>}
        {params.error === "exists" && <p role="alert" className="mb-4 rounded-lg bg-red-50 p-3 text-sm text-red-800">An account with that email already exists.</p>}
        {params.error === "registration" && <p role="alert" className="mb-4 rounded-lg bg-red-50 p-3 text-sm text-red-800">Check your details. Passwords must be at least 10 characters.</p>}
        <LoginForm />
        <details className="mt-6 border-t pt-5">
          <summary className="cursor-pointer text-center text-sm font-semibold text-[#a85312]">Create a new account</summary>
          <form action={registerAction} className="mt-4 space-y-3">
            <label className="block text-sm font-semibold">Your name<input className="form-control mt-1" name="name" required maxLength={120} /></label>
            <label className="block text-sm font-semibold">Email<input className="form-control mt-1" name="email" type="email" required /></label>
            <label className="block text-sm font-semibold">Password<input className="form-control mt-1" name="password" type="password" minLength={10} required /></label>
            <label className="block text-sm font-semibold">Project name<input className="form-control mt-1" name="projectName" placeholder="e.g. Our family home" maxLength={160} required /></label>
            <button className="btn-secondary w-full">Create account</button>
          </form>
        </details>
        <p className="mt-5 text-xs leading-relaxed text-gray-500">By using this app, you store project, financial and optional supplier-contact data in the configured database. Exports may contain financial and supplier information; protect downloaded backup files.</p>
      </div>
    </section>
  </main>;
}
