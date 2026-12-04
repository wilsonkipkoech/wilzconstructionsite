"use client";

import { FormEvent, useState } from "react";
import { signIn } from "next-auth/react";
import { useRouter } from "next/navigation";

export function LoginForm() {
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);
  const router = useRouter();
  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setBusy(true);
    setError("");
    const form = new FormData(event.currentTarget);
    const result = await signIn("credentials", { email: form.get("email"), password: form.get("password"), redirect: false });
    setBusy(false);
    if (result?.error) { setError("Email or password is incorrect."); return; }
    router.push("/");
    router.refresh();
  }
  return <form onSubmit={submit} className="space-y-4">
    {error && <p role="alert" className="rounded-lg bg-red-50 p-3 text-sm text-red-800">{error}</p>}
    <label className="block text-sm font-semibold">Email<input className="form-control mt-1.5" name="email" type="email" required autoComplete="email" /></label>
    <label className="block text-sm font-semibold">Password<input className="form-control mt-1.5" name="password" type="password" required autoComplete="current-password" /></label>
    <button className="btn-primary w-full" disabled={busy}>{busy ? "Signing in..." : "Sign in"}</button>
  </form>;
}
