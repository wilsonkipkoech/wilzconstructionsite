import { redirect } from "next/navigation";
import Link from "next/link";
import { CheckCircle2, ClipboardList, Download, Hammer, HandCoins, Plus, Receipt, TrendingUp } from "lucide-react";
import { PageHeading } from "@/components/page-heading";
import { Notice } from "@/components/notice";
import { MarkPaidButton, RowActions } from "@/components/transaction-form";
import { deletePaymentAction, markAsPaidAction } from "@/app/actions";
import { PaymentStatusBadge } from "@/components/ui/badge";
import { SectionCard } from "@/components/ui/card";
import { Pagination, TableToolbar } from "@/components/ui/data-table";
import { EmptyState } from "@/components/ui/empty-state";
import { StatCard } from "@/components/ui/stat-card";
import { UrlSelect } from "@/components/ui/url-controls";
import { getOwnedProject } from "@/lib/project";
import { formatMoney, materialTotal, paymentStatus, sumMoney } from "@/lib/money";
import { pageWindow, parseListParams, readParam, type RawSearchParams } from "@/lib/list-params";
import { prisma } from "@/lib/prisma";

export const dynamic = "force-dynamic";
export default async function PaymentsPage({ searchParams }: { searchParams: Promise<RawSearchParams> }) {
  const project = await getOwnedProject();
  if (!project) redirect("/setup");
  const params = await searchParams;
  const list = parseListParams(params, { sorts: ["date"] as const, defaultSort: "date" });
  const typeFilter = readParam(params, "type");
  const showMaterial = typeFilter !== "expense";
  const showExpense = typeFilter !== "material";
  const materialWhere = { delivery: { projectId: project.id } };
  const expenseWhere = { expense: { projectId: project.id } };

  const [materials, expenses, paidM, paidE, countM, countE] = await Promise.all([
    prisma.materialDelivery.findMany({ where: { projectId: project.id }, select: { id: true, material: true, quantity: true, unitCost: true, payments: { select: { amount: true } } }, orderBy: { date: "desc" } }),
    prisma.expense.findMany({ where: { projectId: project.id }, select: { id: true, description: true, amount: true, payments: { select: { amount: true } } }, orderBy: { date: "desc" } }),
    prisma.materialPayment.aggregate({ where: materialWhere, _sum: { amount: true } }),
    prisma.expensePayment.aggregate({ where: expenseWhere, _sum: { amount: true } }),
    showMaterial ? prisma.materialPayment.count({ where: materialWhere }) : 0,
    showExpense ? prisma.expensePayment.count({ where: expenseWhere }) : 0,
  ]);

  // History spans two tables: fetch at most (skip + take) newest rows from each, merge, then slice the page.
  const historyTotal = countM + countE;
  const win = pageWindow(list.page, list.pageSize, historyTotal);
  const limit = win.skip + win.take;
  const [historyM, historyE] = await Promise.all([
    showMaterial ? prisma.materialPayment.findMany({ where: materialWhere, include: { delivery: { select: { material: true } } }, orderBy: [{ date: "desc" }, { createdAt: "desc" }], take: limit }) : [],
    showExpense ? prisma.expensePayment.findMany({ where: expenseWhere, include: { expense: { select: { description: true } } }, orderBy: [{ date: "desc" }, { createdAt: "desc" }], take: limit }) : [],
  ]);
  const history = [
    ...historyM.map(p => ({ id: p.id, date: p.date, created: p.createdAt, label: p.delivery.material, amount: p.amount, reference: p.reference, kind: "Material" as const })),
    ...historyE.map(p => ({ id: p.id, date: p.date, created: p.createdAt, label: p.expense.description, amount: p.amount, reference: p.reference, kind: "Expense" as const })),
  ].sort((a, b) => b.date.getTime() - a.date.getTime() || b.created.getTime() - a.created.getTime()).slice(win.skip, limit);

  const rows = [
    ...materials.map(m => { const cost = materialTotal(m.quantity, m.unitCost); return { id: m.id, label: m.material, kind: "Material" as const, cost, paid: sumMoney(m.payments.map(p => p.amount)) }; }),
    ...expenses.map(e => ({ id: e.id, label: e.description, kind: "Expense" as const, cost: e.amount, paid: sumMoney(e.payments.map(p => p.amount)) })),
  ];
  const incurred = sumMoney(rows.map(r => r.cost));
  const paid = sumMoney([paidM._sum.amount ?? 0, paidE._sum.amount ?? 0]);
  const open = rows.filter(r => r.cost.gt(r.paid)).sort((a, b) => b.cost.sub(b.paid).comparedTo(a.cost.sub(a.paid)));
  const fmt = (n: Parameters<typeof formatMoney>[0]) => formatMoney(n, project.currency);

  return <>
    <PageHeading title="Payment tracker" description="Incurred costs and cash payments are kept separate. Payments never add to project spend."
      breadcrumbs={[{ label: "Overview", href: "/" }, { label: "Payments" }]}
      action={{ href: "/payments/new", label: "Record payment" }} />
    {params.success && <Notice kind="success">{params.success === "duplicate" ? "This payment request was already processed; it was not recorded twice." : params.success === "payment-updated" ? "Payment updated successfully." : "Payment recorded successfully."}</Notice>}
    {params.error && <Notice kind="error">{params.error === "overpayment" ? "Payment exceeds the current outstanding balance." : params.error === "retry" ? "Another payment was recorded at the same time. Refresh and retry against the updated balance." : "Could not record payment. Check the transaction and amount."}</Notice>}

    <section aria-label="Payment summary" className="grid gap-4 sm:grid-cols-3">
      <StatCard label="Total incurred" value={fmt(incurred)} icon={TrendingUp} tone="info" />
      <StatCard label="Total paid" value={fmt(paid)} icon={CheckCircle2} tone="success" />
      <StatCard label="Outstanding" value={fmt(incurred.sub(paid))} caption={`${open.length} open item${open.length === 1 ? "" : "s"}`} icon={HandCoins} tone={open.length ? "warning" : "success"} />
    </section>

    <div className="mt-6">
      <SectionCard title="Outstanding transactions" description="Costs with an unpaid balance, largest first. Mark one as paid to settle its full balance." bodyClassName="p-0">
        {open.length ? <div className="table-wrap max-h-[460px] overflow-y-auto"><table className="data-table min-w-[760px]">
          <thead><tr><th scope="col">Transaction</th><th scope="col">Status</th><th scope="col" className="text-right">Paid of cost</th><th scope="col" className="text-right">Due</th><th scope="col"><span className="sr-only">Actions</span></th></tr></thead>
          <tbody>{open.map(r => <tr key={r.id}>
            <td><span className="block font-medium text-ink">{r.label}</span><span className="inline-flex items-center gap-1 text-xs text-muted">{r.kind === "Material" ? <Hammer size={12} aria-hidden="true" /> : <ClipboardList size={12} aria-hidden="true" />}{r.kind}</span></td>
            <td><PaymentStatusBadge status={paymentStatus(r.cost, r.paid)} /></td>
            <td className="num"><span className="text-ink">{fmt(r.paid)}</span> <span className="text-subtle">of {fmt(r.cost)}</span></td>
            <td className="num font-semibold text-warning">{fmt(r.cost.sub(r.paid))}</td>
            <td className="py-2"><div className="flex justify-end gap-2"><Link href={`/payments/new?type=${r.kind === "Material" ? "material" : "expense"}&target=${r.id}`} className="btn btn-ghost btn-sm" aria-label={`Record a payment for ${r.label}`}><Plus size={15} aria-hidden="true" />Payment</Link><MarkPaidButton name={r.label} due={fmt(r.cost.sub(r.paid))} onMarkPaid={markAsPaidAction.bind(null, r.kind === "Material" ? "material" : "expense", r.id)} /></div></td>
          </tr>)}</tbody>
        </table></div> : <EmptyState icon={CheckCircle2} title={rows.length ? "Everything is paid" : "No costs recorded yet"} description={rows.length ? "There are no outstanding balances." : "Costs will appear here once you record materials or expenses."} />}
      </SectionCard>
    </div>

    <section className="card mt-6 overflow-hidden" aria-labelledby="history-title">
      <div className="border-b border-line px-5 py-4"><h2 id="history-title" className="text-base font-semibold text-ink">Payment history</h2></div>
      <TableToolbar actions={<Link prefetch={false} href="/api/exports/payments" className="btn btn-secondary btn-sm"><Download size={15} aria-hidden="true" />Export CSV</Link>}>
        <UrlSelect params={params} name="type" label="Filter by type" options={[{ value: "", label: "All payments" }, { value: "material", label: "Materials" }, { value: "expense", label: "Expenses" }]} />
        {typeFilter && <Link href="/payments" className="btn btn-ghost btn-sm">Clear filter</Link>}
      </TableToolbar>
      {history.length ? <>
        <div className="table-wrap"><table className="data-table min-w-[560px]">
          <thead><tr><th scope="col">Date</th><th scope="col">Cost</th><th scope="col">Type</th><th scope="col">Reference</th><th scope="col" className="text-right">Paid</th><th scope="col"><span className="sr-only">Actions</span></th></tr></thead>
          <tbody>{history.map(p => <tr key={p.id}>
            <td className="whitespace-nowrap">{p.date.toISOString().slice(0, 10)}</td>
            <td className="font-medium text-ink">{p.label}</td>
            <td className="text-muted">{p.kind}</td>
            <td className="text-muted">{p.reference ?? <span className="text-subtle">—</span>}</td>
            <td className="num font-semibold text-ink">{fmt(p.amount)}</td>
            <td className="w-12 py-2"><RowActions kind="payment" name={`${fmt(p.amount)} for ${p.label}`} editHref={`/payments/${p.kind === "Material" ? "material" : "expense"}/${p.id}/edit`} onDelete={deletePaymentAction.bind(null, p.kind === "Material" ? "material" : "expense", p.id)} warning="The cost's outstanding balance will increase by this amount." /></td>
          </tr>)}</tbody>
        </table></div>
        <Pagination pathname="/payments" params={params} page={win.page} pageCount={win.pageCount} from={win.from} to={win.to} total={historyTotal} noun="payments" />
      </> : <EmptyState icon={Receipt} variant={typeFilter ? "no-results" : "empty"} title={typeFilter ? "No payments of this type" : "No payments yet"} description="Payments will appear here as you record them." />}
    </section>
  </>;
}
