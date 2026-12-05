"use client";

import { useEffect, useRef } from "react";
import { useRouter } from "next/navigation";
import { useToast, type ToastKind } from "@/components/toast";

/**
 * Shows a server-provided status (from `?success=` / `?error=` query params) as a pop-up
 * notification, then removes those params from the URL so a refresh doesn't repeat it.
 */
export function Notice({ children, kind = "info" }: { children: React.ReactNode; kind?: ToastKind }) {
  const toast = useToast();
  const router = useRouter();
  const shown = useRef(false);
  useEffect(() => {
    if (shown.current) return;
    shown.current = true;
    toast(kind, children);
    const url = new URL(window.location.href);
    if (url.searchParams.has("success") || url.searchParams.has("error")) {
      url.searchParams.delete("success");
      url.searchParams.delete("error");
      router.replace(`${url.pathname}${url.search}`, { scroll: false });
    }
  }, [children, kind, router, toast]);
  return null;
}
