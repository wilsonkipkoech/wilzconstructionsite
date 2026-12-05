"use client";

import { createContext, useCallback, useContext, useEffect, useRef, useState } from "react";
import { usePathname } from "next/navigation";
import { AlertTriangle, Info } from "lucide-react";

export type ConfirmOptions = {
  title: string;
  description?: React.ReactNode;
  /** Extra lines shown as a definition list, e.g. the record being affected. */
  details?: [string, string][];
  confirmLabel?: string;
  pendingLabel?: string;
  cancelLabel?: string;
  tone?: "danger" | "default";
  /** Runs while the dialog stays open showing a pending state; duplicate clicks are ignored. */
  onConfirm?: () => Promise<unknown>;
};

type ConfirmFn = (options: ConfirmOptions) => Promise<boolean>;
const ConfirmContext = createContext<ConfirmFn | null>(null);

export function useConfirm(): ConfirmFn {
  const ctx = useContext(ConfirmContext);
  // Fallback keeps components usable outside the provider (e.g. in isolated tests).
  return ctx ?? (async (o) => window.confirm(o.title));
}

type Pending = ConfirmOptions & { resolve: (value: boolean) => void };

export function ConfirmProvider({ children }: { children: React.ReactNode }) {
  const [current, setCurrent] = useState<Pending | null>(null);
  const [working, setWorking] = useState(false);
  const dialogRef = useRef<HTMLDialogElement>(null);
  const pathname = usePathname();
  const [shownPath, setShownPath] = useState(pathname);

  const confirm = useCallback<ConfirmFn>(options => new Promise<boolean>(resolve => {
    setWorking(false);
    setCurrent({ ...options, resolve });
  }), []);

  const finish = useCallback((result: boolean) => {
    setCurrent(prev => { prev?.resolve(result); return null; });
    setWorking(false);
  }, []);

  // Dismiss if the user navigates away while the dialog is open.
  if (pathname !== shownPath) {
    setShownPath(pathname);
    if (current) finish(false);
  }

  // Keep the native <dialog> open state in sync with React state.
  useEffect(() => {
    const dialog = dialogRef.current;
    if (!dialog) return;
    if (current && !dialog.open) dialog.showModal();
    if (!current && dialog.open) dialog.close();
  }, [current]);

  async function accept() {
    if (!current || working) return;
    if (!current.onConfirm) return finish(true);
    setWorking(true);
    try { await current.onConfirm(); } finally { finish(true); }
  }

  const danger = current?.tone === "danger";
  const Icon = danger ? AlertTriangle : Info;
  return <ConfirmContext.Provider value={confirm}>
    {children}
    <dialog ref={dialogRef} className="modal m-auto" aria-labelledby="confirm-title" aria-describedby="confirm-desc"
      onCancel={event => { event.preventDefault(); if (!working) finish(false); }}
      onClick={event => { if (event.target === dialogRef.current && !working) finish(false); }}>
      {current && <div className="w-[440px] max-w-full rounded-2xl border border-line bg-surface p-6 shadow-pop">
        <div className="flex gap-4">
          <span className={`grid h-10 w-10 shrink-0 place-items-center rounded-full ${danger ? "bg-danger-soft text-danger" : "bg-info-soft text-info"}`}><Icon size={20} aria-hidden="true" /></span>
          <div className="min-w-0 flex-1">
            <h2 id="confirm-title" className="text-lg font-semibold text-ink">{current.title}</h2>
            <div id="confirm-desc" className="mt-1 text-sm text-muted">{current.description}</div>
            {current.details && <dl className="mt-3 space-y-1 rounded-xl bg-surface-muted p-3 text-sm">{current.details.map(([k, v]) => <div key={k} className="flex justify-between gap-4"><dt className="text-muted">{k}</dt><dd className="text-right font-medium text-ink">{v}</dd></div>)}</dl>}
          </div>
        </div>
        <div className="mt-6 flex flex-col-reverse gap-2 sm:flex-row sm:justify-end">
          <button type="button" className="btn btn-secondary" onClick={() => finish(false)} disabled={working} autoFocus>{current.cancelLabel ?? "Cancel"}</button>
          <button type="button" className={`btn ${danger ? "btn-danger" : "btn-primary"}`} onClick={accept} disabled={working} aria-busy={working}>
            {working ? current.pendingLabel ?? "Working…" : current.confirmLabel ?? "Confirm"}
          </button>
        </div>
      </div>}
    </dialog>
  </ConfirmContext.Provider>;
}
