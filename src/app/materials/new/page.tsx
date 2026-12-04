import { redirect } from "next/navigation";
import { AppShell } from "@/components/app-shell";
import { PageHeading } from "@/components/page-heading";
import { MaterialForm } from "@/components/transaction-form";
import { getOwnedProject } from "@/lib/project";

export const dynamic = "force-dynamic";
export default async function NewMaterialPage() {
  const project = await getOwnedProject();
  if (!project) redirect("/setup");
  return <AppShell active="/materials"><PageHeading title="Add material delivery" description="Cost is calculated on save. Any initial payment is recorded separately." /><MaterialForm phases={project.phases.map(({ id, name, status }) => ({ id, name, status }))} suppliers={project.suppliers.map(({ id, name }) => ({ id, name }))} threshold={project.highValueThreshold.toString()} /></AppShell>;
}
