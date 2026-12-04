"use client";

import { FormEvent, useState } from "react";

export function BackupControls() {
  const [message, setMessage] = useState("");
  const [busy, setBusy] = useState(false);
  async function restore(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const file = (new FormData(event.currentTarget).get("file"));
    if (!(file instanceof File) || !file.size) { setMessage("Select a backup JSON file."); return; }
    let summary = "The selected file's contents will be validated by the server.";
    try {
      const preview = JSON.parse(await file.text());
      summary = `${preview.project?.name ?? "Project"}: ${preview.phases?.length ?? 0} phases, ${preview.materials?.length ?? 0} materials, ${preview.expenses?.length ?? 0} expenses, and ${preview.suppliers?.length ?? 0} suppliers.`;
    } catch {
      setMessage("The selected file is not valid JSON.");
      return;
    }
    if (!window.confirm(`Restore backup?\n\n${summary}\n\nThis replaces current project data and cannot be undone.`)) return;
    setBusy(true);
    setMessage("");
    const response = await fetch("/api/backup", { method: "POST", body: new FormData(event.currentTarget) });
    const result = await response.json();
    setBusy(false);
    setMessage(response.ok ? "Backup restored successfully." : result.error ?? "Could not restore the backup.");
    if (response.ok) window.location.reload();
  }
  return <div className="card p-4 sm:p-5">
    <h2 className="font-bold">Backup and restore</h2>
    <p className="mt-1 text-sm text-gray-600">A versioned JSON backup includes project settings, phases, suppliers, costs, payments, and progress history. It never includes credentials.</p>
    <div className="mt-4 flex flex-wrap gap-3"><a className="btn-primary focus-ring inline-flex items-center" href="/api/backup">Download project backup</a></div>
    <form className="mt-5 grid gap-3 border-t pt-4 sm:grid-cols-[1fr_auto]" onSubmit={restore}>
      <label className="text-sm font-semibold">Restore from a JSON file (maximum 10 MB)<input className="form-control mt-1.5" type="file" name="file" accept="application/json,.json" required /></label>
      <button disabled={busy} className="btn-secondary self-end">{busy ? "Restoring…" : "Validate and restore"}</button>
    </form>
    {message && <p role="status" className="mt-3 text-sm">{message}</p>}
    <p className="mt-3 text-xs text-gray-500">Keep downloaded backups private. They may contain supplier contact and financial information.</p>
  </div>;
}
