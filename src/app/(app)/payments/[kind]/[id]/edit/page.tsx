import { notFound, redirect } from "next/navigation";
import { PageHeading } from "@/components/page-heading";
import { PaymentEditForm, type PaymentInitial } from "@/components/transaction-form";
import { getOwnedProject } from "@/lib/project";
import { materialTotal, sumMoney } from "@/lib/money";
import { prisma } from "@/lib/prisma";

export const dynamic = "force-dynamic";
export default async function EditPaymentPage({ params }: { params: Promise<{ kind: string; id: string }> }) {
  const project = await getOwnedProject();
  if (!project) redirect("/setup");
  const { kind, id } = await params;
  let initial: PaymentInitial | null = null;
  if (kind === "material") {
    const p = await prisma.materialPayment.findFirst({ where: { id, delivery: { projectId: project.id } }, include: { delivery: { include: { payments: { select: { id: true, amount: true } } } } } });
    if (p) {
      const cost = materialTotal(p.delivery.quantity, p.delivery.unitCost);
      const others = sumMoney(p.delivery.payments.filter(x => x.id !== id).map(x => x.amount));
      initial = { kind, id, label: p.delivery.material, date: p.date.toISOString().slice(0, 10), amount: p.amount.toFixed(2), reference: p.reference, cost: cost.toFixed(2), maxAmount: cost.sub(others).toFixed(2) };
    }
  } else if (kind === "expense") {
    const p = await prisma.expensePayment.findFirst({ where: { id, expense: { projectId: project.id } }, include: { expense: { include: { payments: { select: { id: true, amount: true } } } } } });
    if (p) {
      const others = sumMoney(p.expense.payments.filter(x => x.id !== id).map(x => x.amount));
      initial = { kind, id, label: p.expense.description, date: p.date.toISOString().slice(0, 10), amount: p.amount.toFixed(2), reference: p.reference, cost: p.expense.amount.toFixed(2), maxAmount: p.expense.amount.sub(others).toFixed(2) };
    }
  }
  if (!initial) notFound();
  return <>
    <PageHeading title="Edit payment" description={<>Payment for <strong className="text-ink">{initial.label}</strong>.</>}
      breadcrumbs={[{ label: "Overview", href: "/" }, { label: "Payments", href: "/payments" }, { label: "Edit payment" }]} />
    <PaymentEditForm initial={initial} currency={project.currency} />
  </>;
}
