"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { useSyncExternalStore } from "react";
import { ChevronsLeft, ChevronsRight, Hammer } from "lucide-react";
import { cn } from "@/lib/utils";
import { isActive, navGroups } from "@/components/shell/nav-items";

const KEY = "sidebar-collapsed";
const listeners = new Set<() => void>();
function subscribe(cb: () => void) { listeners.add(cb); return () => listeners.delete(cb); }
function getCollapsed() { try { return localStorage.getItem(KEY) === "1"; } catch { return false; } }
function setCollapsed(value: boolean) {
  try { localStorage.setItem(KEY, value ? "1" : "0"); } catch { /* ignore */ }
  listeners.forEach(l => l());
}

export function NavLinks({ collapsed = false, onNavigate }: { collapsed?: boolean; onNavigate?: () => void }) {
  const pathname = usePathname();
  return <nav aria-label="Main" className="space-y-5 short:space-y-3 tiny:space-y-1.5">
    {navGroups.map(group => <div key={group.label}>
      <p className={cn("mb-2 px-3 text-[11px] font-semibold uppercase tracking-widest text-sidebar-ink/60 short:mb-1 tiny:sr-only", collapsed && "sr-only")}>{group.label}</p>
      <ul className="space-y-1 short:space-y-0.5">{group.items.map(({ href, label, icon: Icon }) => {
        const active = isActive(pathname, href);
        return <li key={href}><Link href={href} onClick={onNavigate} aria-current={active ? "page" : undefined} title={collapsed ? label : undefined}
          className={cn("focus-ring group relative flex min-h-11 items-center gap-3 rounded-xl px-3 text-sm transition-colors short:min-h-9 tiny:min-h-8",
            active ? "bg-sidebar-active font-semibold text-white" : "text-sidebar-ink hover:bg-sidebar-hover hover:text-white",
            collapsed && "justify-center px-0")}>
          {active && <span aria-hidden="true" className="absolute inset-y-2 left-0 w-1 rounded-r-full bg-brand" />}
          <Icon size={19} aria-hidden="true" className={active ? "text-brand" : ""} />
          <span className={cn(collapsed && "sr-only")}>{label}</span>
        </Link></li>;
      })}</ul>
    </div>)}
  </nav>;
}

export function Brand({ collapsed = false }: { collapsed?: boolean }) {
  return <Link href="/" className={cn("focus-ring flex items-center gap-3 rounded-xl", collapsed && "justify-center")}>
    <span className="grid h-10 w-10 shrink-0 place-items-center rounded-xl bg-brand text-white short:h-9 short:w-9"><Hammer size={20} aria-hidden="true" /></span>
    <span className={cn("leading-tight", collapsed && "sr-only")}><strong className="block text-base tracking-wide text-white">WILZ BUILD</strong><small className="text-xs text-sidebar-ink/70">Site cost tracker</small></span>
  </Link>;
}

/** Desktop sidebar with a persisted collapsed state. Hidden below the `lg` breakpoint. */
export function Sidebar() {
  const collapsed = useSyncExternalStore(subscribe, getCollapsed, () => false);
  return <aside className={cn("sticky top-0 hidden h-screen shrink-0 flex-col overflow-hidden bg-sidebar py-5 transition-[width] duration-200 short:py-3 lg:flex", collapsed ? "w-[84px] px-3" : "w-[264px] px-4")}>
    <div className="mb-7 px-1 short:mb-4 tiny:mb-2"><Brand collapsed={collapsed} /></div>
    {/* No scroll container: spacing compacts on short screens so every item fits. */}
    <div className="min-h-0 flex-1"><NavLinks collapsed={collapsed} /></div>
    <div className="mt-3 border-t border-white/10 pt-3 short:mt-2 short:pt-2">
      <button type="button" onClick={() => setCollapsed(!collapsed)} aria-label={collapsed ? "Expand sidebar" : "Collapse sidebar"} title={collapsed ? "Expand sidebar" : "Collapse sidebar"}
        className={cn("focus-ring flex min-h-10 w-full items-center gap-3 rounded-xl px-3 text-sm text-sidebar-ink hover:bg-sidebar-hover hover:text-white short:min-h-9", collapsed && "justify-center px-0")}>
        {collapsed ? <ChevronsRight size={18} aria-hidden="true" /> : <><ChevronsLeft size={18} aria-hidden="true" />Collapse</>}
      </button>
    </div>
  </aside>;
}
