"use client";

import { useCallback, useEffect, useId, useRef, useState } from "react";
import Link from "next/link";
import { MoreHorizontal } from "lucide-react";
import { cn } from "@/lib/utils";

export type MenuItem =
  | { type: "link"; label: string; href: string; icon?: React.ElementType }
  | { type: "button"; label: string; onSelect: () => void; icon?: React.ElementType; tone?: "danger"; disabled?: boolean };

/**
 * Accessible action menu. Uses fixed positioning so it isn't clipped by scrolling table containers.
 * Keyboard: Enter/Space/ArrowDown opens, arrows move, Escape closes and returns focus.
 */
export function DropdownMenu({ label, items, triggerClassName }: { label: string; items: MenuItem[]; triggerClassName?: string }) {
  const [open, setOpen] = useState(false);
  const [pos, setPos] = useState<{ top: number; right: number } | null>(null);
  const ITEM_H = 38, PAD = 14;
  const triggerRef = useRef<HTMLButtonElement>(null);
  const menuRef = useRef<HTMLDivElement>(null);
  const menuId = useId();

  const close = useCallback((refocus = true) => {
    setOpen(false);
    if (refocus) triggerRef.current?.focus();
  }, []);

  function toggle() {
    if (open) return close();
    const rect = triggerRef.current!.getBoundingClientRect();
    // Open upwards when there isn't room below (e.g. last rows of a table near the viewport bottom).
    const height = items.length * ITEM_H + PAD;
    const below = rect.bottom + 6 + height <= window.innerHeight;
    setPos({ top: below ? rect.bottom + 6 : Math.max(8, rect.top - 6 - height), right: window.innerWidth - rect.right });
    setOpen(true);
  }

  useEffect(() => {
    if (!open) return;
    // preventScroll: focusing must not scroll the page, which would close the menu.
    menuRef.current?.querySelector<HTMLElement>("[role=menuitem]:not([aria-disabled=true])")?.focus({ preventScroll: true });
    const onPointer = (e: PointerEvent) => {
      if (!menuRef.current?.contains(e.target as Node) && !triggerRef.current?.contains(e.target as Node)) close(false);
    };
    const onScroll = () => close(false);
    document.addEventListener("pointerdown", onPointer);
    window.addEventListener("scroll", onScroll, true);
    window.addEventListener("resize", onScroll);
    return () => {
      document.removeEventListener("pointerdown", onPointer);
      window.removeEventListener("scroll", onScroll, true);
      window.removeEventListener("resize", onScroll);
    };
  }, [open, close]);

  function onMenuKey(e: React.KeyboardEvent) {
    const nodes = [...(menuRef.current?.querySelectorAll<HTMLElement>("[role=menuitem]:not([aria-disabled=true])") ?? [])];
    const index = nodes.indexOf(document.activeElement as HTMLElement);
    const go = (n?: HTMLElement) => n?.focus({ preventScroll: true });
    if (e.key === "Escape") { e.preventDefault(); close(); }
    else if (e.key === "ArrowDown") { e.preventDefault(); go(nodes[(index + 1) % nodes.length]); }
    else if (e.key === "ArrowUp") { e.preventDefault(); go(nodes[(index - 1 + nodes.length) % nodes.length]); }
    else if (e.key === "Home") { e.preventDefault(); go(nodes[0]); }
    else if (e.key === "End") { e.preventDefault(); go(nodes[nodes.length - 1]); }
    else if (e.key === "Tab") close(false);
  }

  const itemClass = "flex w-full items-center gap-2.5 rounded-lg px-3 py-2 text-left text-sm outline-none focus:bg-surface-muted hover:bg-surface-muted";
  return <>
    <button ref={triggerRef} type="button" aria-label={label} title={label} aria-haspopup="menu" aria-expanded={open} aria-controls={open ? menuId : undefined}
      onClick={toggle} onKeyDown={e => { if (e.key === "ArrowDown" && !open) { e.preventDefault(); toggle(); } }}
      className={cn("btn btn-ghost btn-icon", triggerClassName)}>
      <MoreHorizontal size={18} aria-hidden="true" />
    </button>
    {open && pos && <div ref={menuRef} id={menuId} role="menu" aria-label={label} onKeyDown={onMenuKey}
      className="fixed z-40 min-w-[168px] rounded-xl border border-line bg-surface p-1.5 shadow-pop toast-in" style={{ top: pos.top, right: pos.right }}>
      {items.map(item => {
        const Icon = item.icon;
        if (item.type === "link") return <Link key={item.label} href={item.href} role="menuitem" className={cn(itemClass, "text-ink")} onClick={() => close(false)}>{Icon && <Icon size={16} aria-hidden="true" />}{item.label}</Link>;
        return <button key={item.label} type="button" role="menuitem" aria-disabled={item.disabled || undefined} disabled={item.disabled}
          className={cn(itemClass, item.tone === "danger" ? "text-danger" : "text-ink", item.disabled && "opacity-50")}
          onClick={() => { close(false); item.onSelect(); }}>{Icon && <Icon size={16} aria-hidden="true" />}{item.label}</button>;
      })}
    </div>}
  </>;
}
