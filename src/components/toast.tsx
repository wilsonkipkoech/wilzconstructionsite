"use client";

import { createContext, useCallback, useContext, useRef, useState } from "react";
import { CheckCircle2, Info, X, XCircle } from "lucide-react";

export type ToastKind = "info" | "success" | "error";
type ToastItem = { id: number; kind: ToastKind; message: React.ReactNode };
type ToastFn = (kind: ToastKind, message: React.ReactNode) => void;

const ToastContext = createContext<ToastFn>(() => {});

export function useToast() {
  return useContext(ToastContext);
}

const styles: Record<ToastKind, string> = {
  info: "border-info/30 border-l-info",
  success: "border-success/30 border-l-success",
  error: "border-danger/30 border-l-danger",
};
const iconColors: Record<ToastKind, string> = { info: "text-info", success: "text-success", error: "text-danger" };
const icons = { info: Info, success: CheckCircle2, error: XCircle };

export function ToastProvider({ children }: { children: React.ReactNode }) {
  const [toasts, setToasts] = useState<ToastItem[]>([]);
  const nextId = useRef(0);

  const dismiss = useCallback((id: number) => setToasts(list => list.filter(t => t.id !== id)), []);
  const toast = useCallback<ToastFn>((kind, message) => {
    const id = ++nextId.current;
    setToasts(list => [...list.slice(-3), { id, kind, message }]);
    setTimeout(() => dismiss(id), kind === "error" ? 7000 : 4500);
  }, [dismiss]);

  return <ToastContext.Provider value={toast}>
    {children}
    <div aria-live="polite" className="pointer-events-none fixed inset-x-4 top-4 z-50 flex flex-col items-end gap-2 sm:left-auto sm:right-6 sm:w-[380px]">
      {toasts.map(t => {
        const Icon = icons[t.kind];
        return <div key={t.id} role={t.kind === "error" ? "alert" : "status"} className={`toast-in pointer-events-auto flex w-full items-start gap-3 rounded-xl border border-l-4 bg-surface px-4 py-3 text-sm text-ink shadow-pop ${styles[t.kind]}`}>
          <Icon size={18} className={`mt-0.5 shrink-0 ${iconColors[t.kind]}`} aria-hidden="true" />
          <div className="flex-1">{t.message}</div>
          <button type="button" onClick={() => dismiss(t.id)} className="focus-ring -mr-1 rounded p-0.5 text-muted hover:text-ink" aria-label="Dismiss notification"><X size={16} /></button>
        </div>;
      })}
    </div>
  </ToastContext.Provider>;
}
