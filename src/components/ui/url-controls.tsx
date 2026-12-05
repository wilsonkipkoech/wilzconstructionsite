"use client";

import { useEffect, useRef, useState, useTransition } from "react";
import { usePathname, useRouter } from "next/navigation";
import { Loader2, Search, X } from "lucide-react";
import { listHref, type RawSearchParams } from "@/lib/list-params";
import { cn } from "@/lib/utils";

/**
 * Debounced search box synced to `?q=`. Navigations use `replace` inside a transition, so a newer
 * keystroke supersedes an in-flight request instead of racing it.
 */
export function SearchInput({ params, placeholder, label, delay = 350 }: { params: RawSearchParams; placeholder: string; label: string; delay?: number }) {
  const router = useRouter();
  const pathname = usePathname();
  const initial = typeof params.q === "string" ? params.q : "";
  const [value, setValue] = useState(initial);
  const [pending, startTransition] = useTransition();
  const timer = useRef<ReturnType<typeof setTimeout>>(undefined);
  const lastSent = useRef(initial);

  useEffect(() => () => clearTimeout(timer.current), []);

  function navigate(next: string) {
    const q = next.trim();
    if (q === lastSent.current) return;
    lastSent.current = q;
    startTransition(() => router.replace(listHref(pathname, params, { q: q || null, page: null }), { scroll: false }));
  }

  function onChange(next: string) {
    setValue(next);
    clearTimeout(timer.current);
    timer.current = setTimeout(() => navigate(next), delay);
  }

  return <div className="relative w-full sm:w-72" role="search">
    <label className="sr-only" htmlFor="table-search">{label}</label>
    <Search size={16} aria-hidden="true" className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-subtle" />
    <input id="table-search" type="search" value={value} onChange={e => onChange(e.target.value)}
      onKeyDown={e => { if (e.key === "Enter") { e.preventDefault(); clearTimeout(timer.current); navigate(value); } }}
      placeholder={placeholder} className="form-control form-control-sm pl-9 pr-9" autoComplete="off" />
    {pending ? <Loader2 size={16} aria-label="Searching" className="absolute right-3 top-1/2 -translate-y-1/2 animate-spin text-subtle" />
      : value && <button type="button" aria-label="Clear search" onClick={() => { setValue(""); clearTimeout(timer.current); navigate(""); }} className="focus-ring absolute right-2 top-1/2 grid h-6 w-6 -translate-y-1/2 place-items-center rounded text-subtle hover:text-ink"><X size={14} /></button>}
  </div>;
}

/** A select whose value lives in a URL query param (filters, page size). Changing it resets to page 1. */
export function UrlSelect({ params, name, label, options, className, hideLabel = true }: {
  params: RawSearchParams; name: string; label: string; options: { value: string; label: string }[]; className?: string; hideLabel?: boolean;
}) {
  const router = useRouter();
  const pathname = usePathname();
  const [pending, startTransition] = useTransition();
  const current = typeof params[name] === "string" ? (params[name] as string) : "";
  const id = `filter-${name}`;
  return <div className={cn("flex items-center gap-2", className)}>
    <label htmlFor={id} className={hideLabel ? "sr-only" : "whitespace-nowrap text-sm text-muted"}>{label}</label>
    <select id={id} value={current} aria-busy={pending} disabled={pending}
      onChange={e => startTransition(() => router.push(listHref(pathname, params, { [name]: e.target.value || null, page: null }), { scroll: false }))}
      className="form-control form-control-sm w-auto min-w-[140px]">
      {options.map(o => <option key={o.value} value={o.value}>{o.label}</option>)}
    </select>
  </div>;
}
