"use client";

import { FormEvent, useState } from "react";
import { Download, Upload } from "lucide-react";
import { useToast } from "@/components/toast";
import { useConfirm } from "@/components/ui/confirm-dialog";
import { SectionCard } from "@/components/ui/card";

export function BackupControls() {
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const toast = useToast();
  const confirm = useConfirm();

  async function restore(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (busy) return;
    const formData = new FormData(event.currentTarget);
    const file = formData.get("file");
    if (!(file instanceof File) || !file.size) { setError("Select a backup JSON file."); return; }
    if (file.size > 10 * 1024 * 1024) { setError("The file is larger than 10 MB."); return; }
    let details: [string, string][] = [];
    try {
      const preview = JSON.parse(await file.text());
      details = [["Project", String(preview.project?.name ?? "—")], ["Phases", String(preview.phases?.length ?? 0)], ["Materials", String(preview.materials?.length ?? 0)], ["Expenses", String(preview.expenses?.length ?? 0)], ["Suppliers", String(preview.suppliers?.length ?? 0)]];
    } catch {
      setError("The selected file is not valid JSON.");
      return;
    }
    setError("");
    await confirm({
      title: "Restore this backup?",
      description: "This replaces current project data and cannot be undone. The server validates the file before anything changes.",
      details,
      confirmLabel: "Restore backup",
      pendingLabel: "Restoring…",
      tone: "danger",
      onConfirm: async () => {
        setBusy(true);
        try {
          const response = await fetch("/api/backup", { method: "POST", body: formData });
          const result = await response.json().catch(() => ({}));
          if (response.ok) { toast("success", "Backup restored successfully."); window.location.reload(); }
          else toast("error", result.error ?? "Could not restore the backup.");
        } catch {
          toast("error", "Could not reach the server. Check your connection and try again.");
        } finally {
          setBusy(false);
        }
      },
    });
  }

  return <SectionCard title="Backup and restore" description="A versioned JSON backup of settings, phases, suppliers, costs, payments, and progress history. Never includes credentials.">
    <a className="btn btn-primary w-full" href="/api/backup"><Download size={16} aria-hidden="true" />Download project backup</a>
    <form className="mt-5 grid gap-3 border-t border-line pt-5" onSubmit={restore} noValidate>
      <div>
        <label htmlFor="backup-file" className="mb-1.5 block text-sm font-medium text-ink">Restore from a JSON file <span className="font-normal text-subtle">(max 10 MB)</span></label>
        <input id="backup-file" className="form-control text-sm file:mr-3 file:rounded-md file:border-0 file:bg-surface-sunken file:px-3 file:py-1 file:text-sm file:font-medium file:text-ink" type="file" name="file" accept="application/json,.json" required aria-invalid={error ? true : undefined} aria-describedby={error ? "backup-error" : undefined} onChange={() => setError("")} />
        {error && <p id="backup-error" role="alert" className="mt-1.5 text-xs font-medium text-danger">{error}</p>}
      </div>
      <button disabled={busy} className="btn btn-secondary" aria-busy={busy}><Upload size={16} aria-hidden="true" />{busy ? "Restoring…" : "Validate and restore"}</button>
    </form>
    <p className="mt-4 text-xs text-muted">Keep downloaded backups private. They may contain supplier contact and financial information.</p>
  </SectionCard>;
}
