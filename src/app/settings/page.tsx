import { redirect } from "next/navigation";
import { AppShell } from "@/components/app-shell";
import { PageHeading } from "@/components/page-heading";
import { Notice } from "@/components/notice";
import { BackupControls } from "@/components/backup-controls";
import { RemoveDemoForm } from "@/components/remove-demo-form";
import { getOwnedProject } from "@/lib/project";
import { updateProjectAction } from "@/app/actions";

export const dynamic = "force-dynamic";
export default async function SettingsPage({ searchParams }: { searchParams: Promise<{ error?: string; success?: string }> }) {
  const project = await getOwnedProject();
  if (!project) redirect("/setup");
  const params = await searchParams;
  return <AppShell active="/settings"><PageHeading title="Settings & backup" description="Manage your project budget, confirmation threshold, and data exports." />
    {params.success === "saved" && <Notice kind="success">Project settings updated.</Notice>}
    {params.success === "demo-removed" && <Notice kind="success">Demo transactions removed. Your account and project remain intact.</Notice>}
    {params.error && <Notice kind="error">This action is not available for the selected project.</Notice>}
    <section className="card mb-5 p-4 sm:p-5"><h2 className="mb-4 font-bold">Project settings</h2><form action={updateProjectAction} className="grid gap-4 sm:grid-cols-2">
      <label className="text-sm font-semibold">Project name<input className="form-control mt-1.5" name="name" defaultValue={project.name} required maxLength={160} /></label>
      <label className="text-sm font-semibold">Currency<select className="form-control mt-1.5" name="currency" defaultValue={project.currency}>{["KES","USD","UGX","TZS","GBP","EUR"].map(code => <option key={code}>{code}</option>)}</select></label>
      <label className="text-sm font-semibold">Total project budget<input className="form-control mt-1.5" type="number" step="0.01" min="0" name="budget" defaultValue={project.budget.toString()} /></label>
      <label className="text-sm font-semibold">High-value transaction threshold<input className="form-control mt-1.5" type="number" step="0.01" min="0" name="highValueThreshold" defaultValue={project.highValueThreshold.toString()} /></label>
      <button className="btn-primary sm:col-span-2">Save settings</button>
    </form></section>
    <div className="mb-5"><BackupControls /></div>
    {project.isDemo && <section className="card border-amber-200 p-4 sm:p-5"><h2 className="font-bold">Start your real project</h2><p className="mt-1 text-sm text-gray-600">Remove demo costs, supplier records, and progress history from this project. The project and account remain.</p><RemoveDemoForm /></section>}
  </AppShell>;
}
