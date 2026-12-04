import { redirect } from "next/navigation";
import { AppShell } from "@/components/app-shell";
import { PageHeading } from "@/components/page-heading";
import { Notice } from "@/components/notice";
import { PaymentForm } from "@/components/transaction-form";
import { getOwnedProject } from "@/lib/project";
import { formatMoney, materialTotal, paymentStatus, sumMoney } from "@/lib/money";
import { prisma } from "@/lib/prisma";

export const dynamic = "force-dynamic";
export default async function PaymentsPage({ searchParams }: { searchParams: Promise<{ error?: string; success?: string }> }) {
  const project = await getOwnedProject();
  if (!project) redirect("/setup");
  const params = await searchParams;
  const [materials, expenses, paymentsM, paymentsE] = await Promise.all([
    prisma.materialDelivery.findMany({ where: { projectId: project.id }, include: { payments: true }, orderBy: { date: "desc" } }),
    prisma.expense.findMany({ where: { projectId: project.id }, include: { payments: true }, orderBy: { date: "desc" } }),
    prisma.materialPayment.findMany({ where: { delivery: { projectId: project.id } }, include: { delivery: true }, orderBy: { date: "desc" } }),
    prisma.expensePayment.findMany({ where: { expense: { projectId: project.id } }, include: { expense: true }, orderBy: { date: "desc" } }),
  ]);
  const incurred = sumMoney([...materials.map(m => materialTotal(m.quantity, m.unitCost)), ...expenses.map(e => e.amount)]);
  const paid = sumMoney([...paymentsM.map(p => p.amount), ...paymentsE.map(p => p.amount)]);
  const materialOptions = materials.map(m => {
    const total = materialTotal(m.quantity, m.unitCost);
    return { id: m.id, material: m.material, total: total.toFixed(2), outstanding: total.sub(sumMoney(m.payments.map(p => p.amount))).toFixed(2) };
  }).filter(m => Number(m.outstanding) > 0);
  const expenseOptions = expenses.map(e => ({
    id: e.id, description: e.description, total: e.amount.toFixed(2),
    outstanding: e.amount.sub(sumMoney(e.payments.map(p => p.amount))).toFixed(2),
  })).filter(e => Number(e.outstanding) > 0);
  return <AppShell active="/payments">
    <PageHeading title="Payment tracker" description="Keep incurred costs and cash payments separate. Payments never add to project spend." />
    {params.success && <Notice kind="success">{params.success === "duplicate" ? "This payment request was already processed; it was not recorded twice." : "Payment recorded."}</Notice>}
    {params.error && <Notice kind="error">{params.error === "overpayment" ? "Payment exceeds the current outstanding balance." : params.error === "retry" ? "Another payment was recorded at the same time. Refresh and retry against the updated balance." : "Could not record payment. Check the transaction and amount."}</Notice>}
    <section className="mb-5 grid gap-3 sm:grid-cols-3">
      {[{ label: "Total incurred", amount: incurred }, { label: "Total paid", amount: paid }, { label: "Outstanding", amount: incurred.sub(paid) }].map(({ label, amount }) => <div key={label} className="card p-4"><p className="text-sm text-gray-600">{label}</p><p className="mt-2 text-xl font-bold">{formatMoney(amount, project.currency)}</p></div>)}
    </section>
    <div className="grid gap-5 lg:grid-cols-[1fr_0.85fr]">
      <section className="card p-4 sm:p-5"><h2 className="mb-4 font-bold">Outstanding transactions</h2>
        {[...materials.map(m => ({ id: m.id, label: m.material, cost: materialTotal(m.quantity, m.unitCost), paid: sumMoney(m.payments.map(p => p.amount)) })), ...expenses.map(e => ({ id: e.id, label: e.description, cost: e.amount, paid: sumMoney(e.payments.map(p => p.amount)) }))].length ?
          <div className="space-y-3">{[...materials.map(m => ({ id: m.id, label: m.material, cost: materialTotal(m.quantity, m.unitCost), paid: sumMoney(m.payments.map(p => p.amount)) })), ...expenses.map(e => ({ id: e.id, label: e.description, cost: e.amount, paid: sumMoney(e.payments.map(p => p.amount)) }))].map(row => {
            const due = row.cost.sub(row.paid);
            return <div key={row.id} className="flex flex-wrap items-center justify-between gap-2 rounded-xl border p-3"><div className="min-w-[140px]"><p className="font-semibold">{row.label}</p><p className="text-xs text-gray-600">{paymentStatus(row.cost, row.paid).replaceAll("_", " ")} · {formatMoney(row.paid, project.currency)} paid</p></div><strong className={due.gt(0) ? "text-amber-800" : "text-green-700"}>{formatMoney(due, project.currency)} due</strong></div>;
          })}</div>
          : <p className="rounded-xl bg-gray-50 p-6 text-center text-sm text-gray-600">No costs recorded yet.</p>}
      </section>
      <section><h2 className="mb-3 text-lg font-bold">Record a payment</h2><PaymentForm materials={materialOptions} expenses={expenseOptions} /></section>
    </div>
    <section className="card mt-5 p-4 sm:p-5"><h2 className="mb-4 font-bold">Payment history</h2>
      {[...paymentsM.map(p => ({ id: p.id, date: p.date, label: p.delivery.material, amount: p.amount, reference: p.reference, kind: "Material" })), ...paymentsE.map(p => ({ id: p.id, date: p.date, label: p.expense.description, amount: p.amount, reference: p.reference, kind: "Expense" }))].sort((a,b) => b.date.getTime() - a.date.getTime()).length ?
        <div className="table-wrap"><table className="w-full text-left text-sm"><thead className="text-xs uppercase text-gray-500"><tr><th className="pb-3 pr-4">Date</th><th className="pb-3 pr-4">Cost</th><th className="pb-3 pr-4">Type / reference</th><th className="pb-3 text-right">Paid</th></tr></thead><tbody>{[...paymentsM.map(p => ({ id: p.id, date: p.date, label: p.delivery.material, amount: p.amount, reference: p.reference, kind: "Material" })), ...paymentsE.map(p => ({ id: p.id, date: p.date, label: p.expense.description, amount: p.amount, reference: p.reference, kind: "Expense" }))].sort((a,b) => b.date.getTime() - a.date.getTime()).map(p => <tr key={p.id} className="border-t"><td className="py-3 pr-4 whitespace-nowrap">{p.date.toISOString().slice(0,10)}</td><td className="py-3 pr-4 font-semibold">{p.label}</td><td className="py-3 pr-4">{p.kind}{p.reference ? ` · ${p.reference}` : ""}</td><td className="py-3 text-right font-semibold">{formatMoney(p.amount, project.currency)}</td></tr>)}</tbody></table></div>
        : <p className="rounded-xl bg-gray-50 p-6 text-center text-sm text-gray-600">Payments will appear here as you record them.</p>}
    </section>
  </AppShell>;
}
