"use client";

import { signOut } from "next-auth/react";
import { LogOut } from "lucide-react";

export function SignOutButton() {
  return <button type="button" onClick={() => signOut({ callbackUrl: "/login" })}
    className="focus-ring flex min-h-11 w-full items-center gap-3 rounded-lg px-3 text-left text-sm text-slate-300 hover:bg-[#2b363e]">
    <LogOut size={17} aria-hidden="true" />Sign out
  </button>;
}
