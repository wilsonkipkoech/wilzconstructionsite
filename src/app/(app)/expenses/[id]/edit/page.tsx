import { notFound, redirect } from "next/navigation";
import { PageHeading } from "@/components/page-heading";
import { ExpenseForm } from "@/components/transaction-form";
import { getOwnedProject } from "@/lib/project";
import { prisma } from "@/lib/prisma";

export const dynamic = "force-dynamic";
export default async function EditExpensePage({ params }: { params: Promise<{ id: string }> }) {
  const project = await getOwnedProject();
  if (!project) redirect("/setup");
  const { id } = await params;
  const expense = await prisma.expense.findFirst({ where: { id, projectId: project.id }, include: { phase: true } });
  if (!expense) notFound();
  const phases = project.phases.map(({ id, name, status }) => ({ id, name, status }));
  if (expense.phase && !phases.some(p => p.id === expense.phase!.id)) phases.unshift({ id: expense.phase.id, name: `${expense.phase.name} (archived)`, status: expense.phase.status });
  return <>
    <PageHeading title="Edit expense" description={<>Update the details for <strong className="text-ink">{expense.description}</strong>.</>}
      breadcrumbs={[{ label: "Overview", href: "/" }, { label: "Expenses", href: "/expenses" }, { label: "Edit" }]} />
    <ExpenseForm phases={phases} threshold={project.highValueThreshold.toString()} currency={project.currency} initial={{
      id: expense.id, version: expense.version, date: expense.date.toISOString().slice(0, 10), phaseId: expense.phaseId, description: expense.description,
      category: expense.category, customCategory: expense.customCategory, amount: expense.amount.toFixed(2), payee: expense.payee, notes: expense.notes,
    }} />
  </>;
}
