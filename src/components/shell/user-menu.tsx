"use client";

import { useEffect, useRef, useState } from "react";
import Link from "next/link";
import { signOut } from "next-auth/react";
import { ChevronDown, LogOut, Settings2 } from "lucide-react";

export function UserMenu({ name, email }: { name: string; email: string }) {
  const [open, setOpen] = useState(false);
  const ref = useRef<HTMLDivElement>(null);
  const triggerRef = useRef<HTMLButtonElement>(null);
  const initials = name.split(/\s+/).filter(Boolean).slice(0, 2).map(p => p[0]?.toUpperCase()).join("") || "U";

  useEffect(() => {
    if (!open) return;
    const onDown = (e: PointerEvent) => { if (!ref.current?.contains(e.target as Node)) setOpen(false); };
    const onKey = (e: KeyboardEvent) => { if (e.key === "Escape") { setOpen(false); triggerRef.current?.focus(); } };
    document.addEventListener("pointerdown", onDown);
    document.addEventListener("keydown", onKey);
    return () => { document.removeEventListener("pointerdown", onDown); document.removeEventListener("keydown", onKey); };
  }, [open]);

  return <div ref={ref} className="relative">
    <button ref={triggerRef} type="button" onClick={() => setOpen(o => !o)} aria-haspopup="menu" aria-expanded={open} aria-label={`Account menu for ${name}`}
      className="focus-ring flex items-center gap-2 rounded-full py-1 pl-1 pr-2 hover:bg-surface-muted">
      <span className="grid h-9 w-9 place-items-center rounded-full bg-brand-soft text-sm font-bold text-brand-ink" aria-hidden="true">{initials}</span>
      <span className="hidden max-w-[160px] truncate text-sm font-medium text-ink sm:block">{name}</span>
      <ChevronDown size={16} aria-hidden="true" className="hidden text-subtle sm:block" />
    </button>
    {open && <div role="menu" aria-label="Account" className="toast-in absolute right-0 top-12 z-40 w-64 rounded-xl border border-line bg-surface p-1.5 shadow-pop">
      <div className="border-b border-line px-3 py-2.5"><p className="truncate text-sm font-semibold text-ink">{name}</p><p className="truncate text-xs text-muted">{email}</p></div>
      <Link role="menuitem" href="/settings" onClick={() => setOpen(false)} className="mt-1 flex items-center gap-2.5 rounded-lg px-3 py-2 text-sm text-ink hover:bg-surface-muted focus:bg-surface-muted focus:outline-none"><Settings2 size={16} aria-hidden="true" />Settings & backup</Link>
      <button role="menuitem" type="button" onClick={() => signOut({ callbackUrl: "/login" })} className="flex w-full items-center gap-2.5 rounded-lg px-3 py-2 text-left text-sm text-danger hover:bg-danger-soft focus:bg-danger-soft focus:outline-none"><LogOut size={16} aria-hidden="true" />Sign out</button>
    </div>}
  </div>;
}
