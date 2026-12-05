"use client";

import { Trash2 } from "lucide-react";
import { removeDemoDataAction } from "@/app/actions";
import { ValidatedForm } from "@/components/ui/form";

export function RemoveDemoForm() {
  return <ValidatedForm action={removeDemoDataAction} confirm={{
    title: "Remove demo data?",
    description: "All demo costs, payments, suppliers, and progress history will be permanently removed from this project. Download a backup first if you need them.",
    confirmLabel: "Remove demo data",
    tone: "danger",
  }}>
    <input type="hidden" name="confirmed" value="yes" />
    <button className="btn btn-danger-outline w-full"><Trash2 size={16} aria-hidden="true" />Remove demo data</button>
    <p className="mt-2 text-xs text-muted">This cannot be undone.</p>
  </ValidatedForm>;
}
