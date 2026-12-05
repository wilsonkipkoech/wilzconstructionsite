"use client";

import { useRef } from "react";
import { Menu, X } from "lucide-react";
import { Brand, NavLinks } from "@/components/shell/sidebar";

/** Off-canvas navigation for small screens, built on <dialog> for focus trapping and Escape handling. */
export function MobileNav({ projectName }: { projectName: string }) {
  const ref = useRef<HTMLDialogElement>(null);
  const close = () => ref.current?.close();
  return <>
    <button type="button" onClick={() => ref.current?.showModal()} aria-label="Open navigation menu" className="btn btn-secondary btn-icon lg:hidden"><Menu size={18} aria-hidden="true" /></button>
    <dialog ref={ref} aria-label="Navigation" onClick={e => { if (e.target === ref.current) close(); }}
      className="modal m-0 h-full max-h-none w-[min(300px,85vw)] max-w-none">
      <div className="flex h-full flex-col bg-sidebar px-4 py-5">
        <div className="mb-6 flex items-center justify-between"><Brand /><button type="button" onClick={close} aria-label="Close navigation menu" className="focus-ring grid h-9 w-9 place-items-center rounded-lg text-sidebar-ink hover:bg-sidebar-hover"><X size={18} /></button></div>
        <div className="flex-1 overflow-y-auto"><NavLinks onNavigate={close} /></div>
        <p className="mt-4 truncate border-t border-white/10 px-3 pt-4 text-xs text-sidebar-ink/70">Project: <span className="font-semibold text-sidebar-ink">{projectName}</span></p>
      </div>
    </dialog>
  </>;
}
