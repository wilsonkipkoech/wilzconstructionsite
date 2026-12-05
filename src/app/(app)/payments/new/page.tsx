import { redirect } from "next/navigation";
import { PageHeading } from "@/components/page-heading";
import { PaymentForm } from "@/components/transaction-form";
import { getOwnedProject } from "@/lib/project";
import { materialTotal, sumMoney } from "@/lib/money";
import { readParam, type RawSearchParams } from "@/lib/list-params";
import { prisma } from "@/lib/prisma";

export const dynamic = "force-dynamic";
export default async function NewPaymentPage({ searchParams }: { searchParams: Promise<RawSearchParams> }) {
  const project = await getOwnedProject();
  if (!project) redirect("/setup");
  const params = await searchParams;
  const [materials, expenses] = await Promise.all([
    prisma.materialDelivery.findMany({ where: { projectId: project.id }, select: { id: true, material: true, quantity: true, unitCost: true, payments: { select: { amount: true } } }, orderBy: { date: "desc" } }),
    prisma.expense.findMany({ where: { projectId: project.id }, select: { id: true, description: true, amount: true, payments: { select: { amount: true } } }, orderBy: { date: "desc" } }),
  ]);
  // Only costs with a remaining balance can receive a payment.
  const materialOptions = materials.map(m => {
    const total = materialTotal(m.quantity, m.unitCost);
    return { id: m.id, label: m.material, total: total.toFixed(2), outstanding: total.sub(sumMoney(m.payments.map(p => p.amount))).toFixed(2) };
  }).filter(m => Number(m.outstanding) > 0);
  const expenseOptions = expenses.map(e => ({ id: e.id, label: e.description, total: e.amount.toFixed(2), outstanding: e.amount.sub(sumMoney(e.payments.map(p => p.amount))).toFixed(2) })).filter(e => Number(e.outstanding) > 0);
  const type = readParam(params, "type");
  const target = readParam(params, "target");
  const defaultType = type === "material" || type === "expense" ? type : undefined;
  const validTarget = (defaultType === "expense" ? expenseOptions : materialOptions).some(o => o.id === target) ? target : undefined;
  return <>
    <PageHeading title="Record payment" description="Payments reduce a cost's outstanding balance. They never add to project spend."
      breadcrumbs={[{ label: "Overview", href: "/" }, { label: "Payments", href: "/payments" }, { label: "Record payment" }]} />
    <PaymentForm materials={materialOptions} expenses={expenseOptions} currency={project.currency} defaultType={defaultType} defaultTargetId={validTarget} />
  </>;
}
