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
    if (busy) return;
    setBusy(true);
    setError("");
    const form = new FormData(event.currentTarget);
    try {
      const result = await signIn("credentials", { email: form.get("email"), password: form.get("password"), redirect: false });
      if (result?.error) { setError("Email or password is incorrect."); setBusy(false); return; }
    } catch {
      setError("Could not reach the server. Try again.");
      setBusy(false);
      return;
    }
    router.push("/");
    router.refresh();
  }
  return <form onSubmit={submit} aria-label="Sign in" className="space-y-4">
    {error && <p role="alert" className="rounded-lg bg-danger-soft p-3 text-sm text-danger">{error}</p>}
    <label className="block text-sm font-medium text-ink">Email<input className="form-control mt-1.5" name="email" type="email" required autoComplete="email" /></label>
    <label className="block text-sm font-medium text-ink">Password<input className="form-control mt-1.5" name="password" type="password" required autoComplete="current-password" /></label>
    <button className="btn btn-primary w-full" disabled={busy} aria-busy={busy}>{busy ? "Signing in..." : "Sign in"}</button>
  </form>;
}
