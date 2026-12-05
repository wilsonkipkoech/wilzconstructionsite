import Link from "next/link";
import { redirect } from "next/navigation";
import { ArrowRight, CircleDollarSign, ClipboardList, CreditCard, Hammer, HandCoins, Landmark, Plus, TrendingUp, Wallet } from "lucide-react";
import { Prisma } from "@prisma/client";
import { PageHeading } from "@/components/page-heading";
import { Badge, PaymentStatusBadge, PhaseStatusBadge } from "@/components/ui/badge";
import { SectionCard } from "@/components/ui/card";
import { DonutChart, Legend, StackedColumnChart, type Series, type Slice } from "@/components/ui/charts";
import { EmptyState } from "@/components/ui/empty-state";
import { ProgressBar } from "@/components/ui/progress";
import { StatCard } from "@/components/ui/stat-card";
import { getOwnedProject } from "@/lib/project";
import { budgetUsed, formatMoney, materialTotal, paymentStatus, remainingBudget, sumMoney } from "@/lib/money";
import { prisma } from "@/lib/prisma";
import { categoryLabel } from "@/lib/categories";

export const dynamic = "force-dynamic";

const monthSeries: Series[] = [
  { key: "materials", name: "Materials", colorClass: "bg-chart-1", swatchClass: "bg-chart-1" },
  { key: "expenses", name: "Expenses", colorClass: "bg-chart-2", swatchClass: "bg-chart-2" },
];
const slicePalette = [
  ["stroke-chart-1", "bg-chart-1"], ["stroke-chart-2", "bg-chart-2"], ["stroke-chart-3", "bg-chart-3"],
  ["stroke-chart-4", "bg-chart-4"], ["stroke-chart-5", "bg-chart-5"], ["stroke-chart-6", "bg-chart-6"],
] as const;

function monthKey(date: Date) {
  return `${date.getUTCFullYear()}-${String(date.getUTCMonth() + 1).padStart(2, "0")}`;
}

export default async function DashboardPage() {
  const project = await getOwnedProject();
  if (!project) redirect("/setup");
  // Only the columns needed for aggregation are loaded; payments are summed in the database.
  const [materials, expenses, phases, materialPaid, expensePaid] = await Promise.all([
    prisma.materialDelivery.findMany({ where: { projectId: project.id }, select: { id: true, material: true, quantity: true, unitCost: true, phaseId: true, date: true, createdAt: true }, orderBy: [{ date: "desc" }, { createdAt: "desc" }] }),
    prisma.expense.findMany({ where: { projectId: project.id }, select: { id: true, description: true, amount: true, category: true, phaseId: true, date: true, createdAt: true }, orderBy: [{ date: "desc" }, { createdAt: "desc" }] }),
    prisma.constructionPhase.findMany({ where: { projectId: project.id, archivedAt: null }, orderBy: { order: "asc" } }),
    prisma.materialPayment.groupBy({ by: ["deliveryId"], where: { delivery: { projectId: project.id } }, _sum: { amount: true } }),
    prisma.expensePayment.groupBy({ by: ["expenseId"], where: { expense: { projectId: project.id } }, _sum: { amount: true } }),
  ]);
  const currency = project.currency;
  const fmt = (n: Prisma.Decimal | number) => formatMoney(n, currency);
  const fmtNum = (n: number) => formatMoney(n, currency);

  const materialRows = materials.map(m => ({ ...m, total: materialTotal(m.quantity, m.unitCost) }));
  const materialSpend = sumMoney(materialRows.map(m => m.total));
  const expenseSpend = sumMoney(expenses.map(e => e.amount));
  const spent = materialSpend.add(expenseSpend);
  const paidByMaterial = new Map(materialPaid.map(p => [p.deliveryId, p._sum.amount ?? new Prisma.Decimal(0)]));
  const paidByExpense = new Map(expensePaid.map(p => [p.expenseId, p._sum.amount ?? new Prisma.Decimal(0)]));
  const paid = sumMoney([...paidByMaterial.values(), ...paidByExpense.values()]);
  const outstanding = spent.sub(paid);
  const budgetPct = budgetUsed(spent, project.budget)?.toNumber() ?? null;
  const activePhase = phases.find(p => p.status === "IN_PROGRESS") ?? phases.find(p => p.status === "NOT_STARTED");
  const overallProgress = phases.length ? Math.round(phases.reduce((t, p) => t + Number(p.progress), 0) / phases.length) : 0;

  // Last 6 calendar months (UTC, matching how dates are stored).
  const now = new Date();
  const months = Array.from({ length: 6 }, (_, i) => new Date(Date.UTC(now.getUTCFullYear(), now.getUTCMonth() - 5 + i, 1)));
  const monthly = new Map(months.map(m => [monthKey(m), { materials: 0, expenses: 0 }]));
  materialRows.forEach(m => { const b = monthly.get(monthKey(m.date)); if (b) b.materials += m.total.toNumber(); });
  expenses.forEach(e => { const b = monthly.get(monthKey(e.date)); if (b) b.expenses += e.amount.toNumber(); });
  const monthData = months.map(m => ({ label: m.toLocaleString("en-KE", { month: "short", timeZone: "UTC" }), values: monthly.get(monthKey(m))! }));
  const hasMonthly = monthData.some(d => d.values.materials + d.values.expenses > 0);

  // Cost breakdown: materials + expense categories (top 4, rest grouped).
  const byCategory = new Map<string, number>();
  expenses.forEach(e => byCategory.set(e.category, (byCategory.get(e.category) ?? 0) + e.amount.toNumber()));
  const categorySlices = [...byCategory.entries()].sort((a, b) => b[1] - a[1]);
  const top = categorySlices.slice(0, 4);
  const rest = categorySlices.slice(4).reduce((s, [, v]) => s + v, 0);
  const rawSlices: [string, number][] = [["Materials", materialSpend.toNumber()], ...top.map(([k, v]) => [categoryLabel(k), v] as [string, number]), ...(rest > 0 ? [["Other expenses", rest] as [string, number]] : [])];
  const slices: Slice[] = rawSlices.filter(([, v]) => v > 0).map(([name, value], i) => ({ name, value, strokeClass: slicePalette[i % 6][0], swatchClass: slicePalette[i % 6][1] }));

  const phaseRows = phases.map(phase => {
    const total = sumMoney([...materialRows.filter(m => m.phaseId === phase.id).map(m => m.total), ...expenses.filter(e => e.phaseId === phase.id).map(e => e.amount)]);
    const pct = phase.budget && phase.budget.gt(0) ? total.div(phase.budget).mul(100).toNumber() : null;
    return { phase, total, pct };
  }).filter(r => r.total.gt(0) || r.phase.budget).slice(0, 8);

  const statusCounts = ["IN_PROGRESS", "NOT_STARTED", "COMPLETED", "ON_HOLD"].map(s => ({ status: s, count: phases.filter(p => p.status === s).length }));

  const recent = [
    ...materialRows.slice(0, 6).map(m => ({ id: m.id, date: m.date, created: m.createdAt, label: m.material, kind: "Material", amount: m.total, href: `/materials/${m.id}/edit`, status: paymentStatus(m.total, paidByMaterial.get(m.id) ?? 0) })),
    ...expenses.slice(0, 6).map(e => ({ id: e.id, date: e.date, created: e.createdAt, label: e.description, kind: "Expense", amount: e.amount, href: `/expenses/${e.id}/edit`, status: paymentStatus(e.amount, paidByExpense.get(e.id) ?? 0) })),
  ].sort((a, b) => b.date.getTime() - a.date.getTime() || b.created.getTime() - a.created.getTime()).slice(0, 6);

  const payables = [
    ...materialRows.map(m => ({ id: m.id, label: m.material, kind: "Material", due: m.total.sub(paidByMaterial.get(m.id) ?? 0) })),
    ...expenses.map(e => ({ id: e.id, label: e.description, kind: "Expense", due: e.amount.sub(paidByExpense.get(e.id) ?? 0) })),
  ].filter(p => p.due.gt(0)).sort((a, b) => b.due.comparedTo(a.due)).slice(0, 5);

  const linkClass = "focus-ring inline-flex items-center gap-1 rounded text-sm font-semibold text-brand-ink hover:underline";

  return <>
    <PageHeading title="Project overview" description={`${project.name}${project.location ? ` · ${project.location}` : ""}`}
      actions={<><Link href="/expenses/new" className="btn btn-secondary"><ClipboardList size={17} aria-hidden="true" />Add expense</Link><Link href="/materials/new" className="btn btn-primary"><Plus size={17} aria-hidden="true" />Add material</Link></>} />
    {project.isDemo && <div role="note" className="mb-6 flex flex-wrap items-center gap-2 rounded-2xl border border-warning/30 bg-warning-soft px-4 py-3 text-sm text-warning"><Badge tone="warning">Demo</Badge><span><strong>Demo project.</strong> Demo prices are examples only and are not current Kenyan market prices.</span></div>}

    <section aria-label="Financial summary" className="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-4">
      <StatCard label="Project budget" value={fmt(project.budget)} caption={project.budget.gt(0) ? "Set in project settings" : <Link href="/settings" className="underline">Set a budget</Link>} icon={Wallet} tone="brand" />
      <StatCard label="Total spent" value={fmt(spent)} caption="Materials + expenses (excludes payments)" icon={TrendingUp} tone="info"
        footer={budgetPct !== null ? <div className="space-y-1.5"><div className="flex justify-between text-xs"><span className="text-muted">Budget used</span><span className="font-semibold text-ink">{budgetPct.toFixed(1)}%</span></div><ProgressBar value={budgetPct} label="Budget used" tone="auto" size="sm" /></div> : undefined} />
      <StatCard label="Budget remaining" value={fmt(remainingBudget(project.budget, spent))} caption={budgetPct === null ? "Budget not set" : budgetPct >= 100 ? "Over budget" : `${(100 - budgetPct).toFixed(1)}% left`} icon={Landmark} tone={budgetPct !== null && budgetPct >= 100 ? "danger" : "success"} />
      <StatCard label="Outstanding" value={fmt(outstanding)} caption={`${fmt(paid)} paid so far`} icon={HandCoins} tone={outstanding.gt(0) ? "warning" : "success"} />
    </section>

    <div className="mt-6 grid gap-6 xl:grid-cols-[minmax(0,1.6fr)_minmax(0,1fr)]">
      <SectionCard title="Monthly spending" description="Costs recorded in the last 6 months, by date incurred." actions={<Legend series={monthSeries} />}>
        {hasMonthly ? <StackedColumnChart data={monthData} series={monthSeries} format={fmtNum} caption="Monthly spending for the last six months" />
          : <EmptyState title="No costs in the last 6 months" description="Spending will chart here as you record materials and expenses." />}
      </SectionCard>
      <SectionCard title="Cost breakdown" description="Share of total spend.">
        {slices.length ? <DonutChart slices={slices} total={spent.toNumber()} format={fmtNum} centerLabel="Total spent" />
          : <EmptyState title="Nothing to break down yet" />}
      </SectionCard>
    </div>

    <div className="mt-6 grid gap-6 xl:grid-cols-[minmax(0,1.6fr)_minmax(0,1fr)]">
      <SectionCard title="Spending by phase" description="Actual spend against each phase budget." actions={<Link href="/reports" className={linkClass}>View report<ArrowRight size={14} aria-hidden="true" /></Link>}>
        {phaseRows.length ? <ul className="space-y-4">{phaseRows.map(({ phase, total, pct }) => <li key={phase.id}>
          <div className="mb-1.5 flex flex-wrap items-baseline justify-between gap-x-3 gap-y-1 text-sm">
            <span className="min-w-0 truncate font-medium text-ink">{phase.name}</span>
            <span className="flex items-center gap-2 text-muted tabular-nums">{fmt(total)}{phase.budget ? <span className="text-subtle">/ {fmt(phase.budget)}</span> : <span className="text-xs text-subtle">no budget</span>}{pct !== null && pct >= 100 ? <Badge tone="danger">Over</Badge> : pct !== null && pct >= 80 ? <Badge tone="warning">{pct.toFixed(0)}%</Badge> : null}</span>
          </div>
          <ProgressBar value={pct ?? 0} label={`${phase.name} budget used`} tone="auto" size="sm" />
        </li>)}</ul> : <EmptyState title="No phase spending yet" description="Assign materials and expenses to phases to compare against budgets." />}
      </SectionCard>
      <SectionCard title="Construction progress" actions={<Link href="/phases" className={linkClass}>Phases<ArrowRight size={14} aria-hidden="true" /></Link>}>
        {activePhase ? <div className="rounded-xl bg-surface-muted p-4">
          <div className="flex items-start justify-between gap-2"><div><p className="text-xs text-muted">Current phase</p><p className="mt-0.5 font-semibold text-ink">{activePhase.name}</p></div><PhaseStatusBadge status={activePhase.status} /></div>
          <div className="mt-3 flex justify-between text-xs"><span className="text-muted">Progress</span><span className="font-semibold text-ink">{Number(activePhase.progress)}%</span></div>
          <ProgressBar value={Number(activePhase.progress)} label={`${activePhase.name} progress`} className="mt-1.5" size="sm" />
        </div> : <p className="text-sm text-muted">No active phase.</p>}
        <div className="mt-5"><div className="flex justify-between text-sm"><span className="text-muted">Overall project progress</span><strong className="text-ink">{overallProgress}%</strong></div><ProgressBar value={overallProgress} label="Overall project progress" tone="success" className="mt-2" /></div>
        <ul className="mt-5 grid grid-cols-2 gap-2">{statusCounts.map(({ status, count }) => <li key={status} className="flex items-center justify-between gap-2 rounded-xl border border-line px-3 py-2"><PhaseStatusBadge status={status} /><span className="font-semibold text-ink tabular-nums">{count}</span></li>)}</ul>
      </SectionCard>
    </div>

    <div className="mt-6 grid gap-6 xl:grid-cols-[minmax(0,1.6fr)_minmax(0,1fr)]">
      <SectionCard title="Recent costs" description="Latest materials and expenses." bodyClassName="p-0" actions={<><Link href="/materials" className={linkClass}>Materials</Link><span className="text-subtle" aria-hidden="true">·</span><Link href="/expenses" className={linkClass}>Expenses</Link></>}>
        {recent.length ? <div className="table-wrap"><table className="data-table min-w-[560px]">
          <thead><tr><th scope="col">Description</th><th scope="col">Type</th><th scope="col">Payment</th><th scope="col">Date</th><th scope="col" className="text-right">Amount</th></tr></thead>
          <tbody>{recent.map(item => <tr key={item.id}>
            <td><Link href={item.href} className="focus-ring rounded font-medium text-ink hover:text-brand-ink">{item.label}</Link></td>
            <td><span className="inline-flex items-center gap-1.5 text-muted">{item.kind === "Material" ? <Hammer size={14} aria-hidden="true" /> : <ClipboardList size={14} aria-hidden="true" />}{item.kind}</span></td>
            <td><PaymentStatusBadge status={item.status} /></td>
            <td className="whitespace-nowrap">{item.date.toISOString().slice(0, 10)}</td>
            <td className="num font-semibold text-ink">{fmt(item.amount)}</td>
          </tr>)}</tbody>
        </table></div> : <EmptyState title="No costs recorded yet" description="Start by adding a material or expense." action={<Link href="/materials/new" className="btn btn-primary btn-sm"><Plus size={16} aria-hidden="true" />Add material</Link>} />}
      </SectionCard>
      <SectionCard title="Largest outstanding" description="Unpaid balances, highest first." actions={<Link href="/payments" className={linkClass}>Payments<ArrowRight size={14} aria-hidden="true" /></Link>}>
        {payables.length ? <ul className="divide-y divide-line">{payables.map(p => <li key={p.id} className="flex items-center justify-between gap-3 py-2.5 first:pt-0 last:pb-0">
          <div className="min-w-0"><p className="truncate text-sm font-medium text-ink">{p.label}</p><p className="text-xs text-muted">{p.kind}</p></div>
          <span className="whitespace-nowrap text-sm font-semibold text-warning tabular-nums">{fmt(p.due)}</span>
        </li>)}</ul> : <EmptyState icon={CircleDollarSign} title="All costs are paid" className="py-6" />}
        <Link href="/payments" className="btn btn-secondary btn-sm mt-5 w-full"><CreditCard size={15} aria-hidden="true" />Record a payment</Link>
      </SectionCard>
    </div>
  </>;
}
