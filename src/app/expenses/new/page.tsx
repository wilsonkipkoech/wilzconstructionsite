import { redirect } from "next/navigation";
import { AppShell } from "@/components/app-shell";
import { PageHeading } from "@/components/page-heading";
import { ExpenseForm } from "@/components/transaction-form";
import { getOwnedProject } from "@/lib/project";

export const dynamic = "force-dynamic";
export default async function NewExpensePage() {
  const project = await getOwnedProject();
  if (!project) redirect("/setup");
  return <AppShell active="/expenses"><PageHeading title="Add expense" description="Record the incurred cost, then capture payments separately." /><ExpenseForm phases={project.phases.map(({ id, name, status }) => ({ id, name, status }))} threshold={project.highValueThreshold.toString()} /></AppShell>;
}
