import { redirect } from "next/navigation";
import { PageHeading } from "@/components/page-heading";
import { ExpenseForm } from "@/components/transaction-form";
import { getOwnedProject } from "@/lib/project";

export const dynamic = "force-dynamic";
export default async function NewExpensePage() {
  const project = await getOwnedProject();
  if (!project) redirect("/setup");
  return <>
    <PageHeading title="Add expense" description="Record the cost of the expense."
      breadcrumbs={[{ label: "Overview", href: "/" }, { label: "Expenses", href: "/expenses" }, { label: "Add expense" }]} />
    <ExpenseForm phases={project.phases.map(({ id, name, status }) => ({ id, name, status }))} threshold={project.highValueThreshold.toString()} currency={project.currency} />
  </>;
}
