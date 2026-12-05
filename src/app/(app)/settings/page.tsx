import { redirect } from "next/navigation";
import { PageHeading } from "@/components/page-heading";
import { Notice } from "@/components/notice";
import { BackupControls } from "@/components/backup-controls";
import { RemoveDemoForm } from "@/components/remove-demo-form";
import { SectionCard } from "@/components/ui/card";
import { ProjectSettingsForm } from "@/components/project-forms";
import { getOwnedProject } from "@/lib/project";

export const dynamic = "force-dynamic";
export default async function SettingsPage({ searchParams }: { searchParams: Promise<{ error?: string; success?: string }> }) {
  const project = await getOwnedProject();
  if (!project) redirect("/setup");
  const params = await searchParams;
  return <>
    <PageHeading title="Settings & backup" description="Manage your project budget, confirmation threshold, and data exports." breadcrumbs={[{ label: "Overview", href: "/" }, { label: "Settings & backup" }]} />
    {params.success === "saved" && <Notice kind="success">Project settings updated.</Notice>}
    {params.success === "demo-removed" && <Notice kind="success">Demo transactions removed. Your account and project remain intact.</Notice>}
    {params.error === "validation" && <Notice kind="error">Check the project settings. Amounts must be valid numbers.</Notice>}
    {params.error && params.error !== "validation" && <Notice kind="error">This action is not available for the selected project.</Notice>}

    <div className="grid gap-6 xl:grid-cols-[minmax(0,1fr)_400px]">
      <ProjectSettingsForm name={project.name} currency={project.currency} budget={project.budget.toString()} highValueThreshold={project.highValueThreshold.toString()} />

      <div className="space-y-6">
        <BackupControls />
        {project.isDemo && <SectionCard title="Start your real project" description="Remove demo costs, supplier records, and progress history. The project and account remain." className="border-warning/40">
          <RemoveDemoForm />
        </SectionCard>}
      </div>
    </div>
  </>;
}
