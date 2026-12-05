import Link from "next/link";
import { redirect } from "next/navigation";
import { CheckCircle2, ClipboardList, Download, FileSpreadsheet, Hammer, TrendingUp } from "lucide-react";
import { PageHeading } from "@/components/page-heading";
import { Badge } from "@/components/ui/badge";
import { SectionCard } from "@/components/ui/card";
import { EmptyState } from "@/components/ui/empty-state";
import { ProgressBar } from "@/components/ui/progress";
import { StatCard } from "@/components/ui/stat-card";
import { getOwnedProject } from "@/lib/project";
import { formatMoney, materialTotal, phaseSpend, phaseVariance, sumMoney } from "@/lib/money";
import { prisma } from "@/lib/prisma";

export const dynamic = "force-dynamic";
const exportsList = [
  ["materials", "Materials register", "Every delivery with quantity, unit cost and total."],
  ["expenses", "Miscellaneous expenses", "All expenses with category, phase and payee."],
  ["costs", "All incurred costs", "Materials and expenses combined."],
  ["payments", "Payments", "Every payment with reference."],
  ["phase-variance", "Phase budget variance", "Budget vs actual for each active phase."],
] as const;

export default async function ReportsPage() {
  const project = await getOwnedProject();
  if (!project) redirect("/setup");
  const [materials, expenseSum, expensesByPhase, phases, paidM, paidE] = await Promise.all([
    prisma.materialDelivery.findMany({ where: { projectId: project.id }, select: { phaseId: true, quantity: true, unitCost: true } }),
    prisma.expense.aggregate({ where: { projectId: project.id }, _sum: { amount: true } }),
    prisma.expense.groupBy({ by: ["phaseId"], where: { projectId: project.id }, _sum: { amount: true } }),
    prisma.constructionPhase.findMany({ where: { projectId: project.id, archivedAt: null }, orderBy: { order: "asc" } }),
    prisma.materialPayment.aggregate({ where: { delivery: { projectId: project.id } }, _sum: { amount: true } }),
    prisma.expensePayment.aggregate({ where: { expense: { projectId: project.id } }, _sum: { amount: true } }),
  ]);
  const fmt = (n: Parameters<typeof formatMoney>[0]) => formatMoney(n, project.currency);
  const materialsTotal = sumMoney(materials.map(m => materialTotal(m.quantity, m.unitCost)));
  const expenseTotal = sumMoney([expenseSum._sum.amount ?? 0]);
  const totalPaid = sumMoney([paidM._sum.amount ?? 0, paidE._sum.amount ?? 0]);
  const totalSpend = materialsTotal.add(expenseTotal);
  const rows = phases.map(phase => {
    const spent = phaseSpend(materials.filter(m => m.phaseId === phase.id).map(m => materialTotal(m.quantity, m.unitCost)), [expensesByPhase.find(e => e.phaseId === phase.id)?._sum.amount ?? 0]);
    const variance = phase.budget ? phaseVariance(phase.budget, spent) : null;
    const used = phase.budget && phase.budget.gt(0) ? spent.div(phase.budget).mul(100).toNumber() : null;
    return { phase, spent, variance, used };
  });
  const budgetTotal = sumMoney(phases.map(p => p.budget ?? 0));

  return <>
    <PageHeading title="Reports" description="Project costs and payment summaries based on recorded transactions." breadcrumbs={[{ label: "Overview", href: "/" }, { label: "Reports" }]} />
    <section aria-label="Totals" className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
      <StatCard label="Project spend" value={fmt(totalSpend)} icon={TrendingUp} tone="info" />
      <StatCard label="Materials" value={fmt(materialsTotal)} icon={Hammer} tone="brand" />
      <StatCard label="Miscellaneous expenses" value={fmt(expenseTotal)} icon={ClipboardList} tone="neutral" />
      <StatCard label="Paid" value={fmt(totalPaid)} caption={`${fmt(totalSpend.sub(totalPaid))} outstanding`} icon={CheckCircle2} tone="success" />
    </section>

    <SectionCard title="Phase budget vs actual" description="Variance is budget minus spend; negative means over budget." className="mt-6" bodyClassName="p-0"
      actions={<Link prefetch={false} href="/api/exports/phase-variance" className="btn btn-secondary btn-sm"><Download size={15} aria-hidden="true" />Export CSV</Link>}>
      {rows.length ? <div className="table-wrap"><table className="data-table min-w-[720px]">
        <thead><tr><th scope="col">Phase</th><th scope="col">Status</th><th scope="col" className="text-right">Budget</th><th scope="col" className="text-right">Spent</th><th scope="col" className="w-40">Used</th><th scope="col" className="text-right">Variance</th></tr></thead>
        <tbody>{rows.map(({ phase, spent, variance, used }) => <tr key={phase.id}>
          <td className="font-medium text-ink">{phase.name}</td>
          <td>{variance === null ? <Badge tone="neutral">No budget</Badge> : variance.lt(0) ? <Badge tone="danger">Over budget</Badge> : used !== null && used >= 80 ? <Badge tone="warning">Near limit</Badge> : <Badge tone="success">Within budget</Badge>}</td>
          <td className="num">{phase.budget ? fmt(phase.budget) : <span className="text-subtle">Not set</span>}</td>
          <td className="num">{fmt(spent)}</td>
          <td>{used !== null ? <div className="flex items-center gap-2"><ProgressBar value={used} label={`${phase.name} budget used`} tone="auto" size="sm" /><span className="w-10 text-right text-xs text-muted tabular-nums">{used.toFixed(0)}%</span></div> : <span className="text-subtle">—</span>}</td>
          <td className={`num font-semibold ${variance?.lt(0) ? "text-danger" : "text-ink"}`}>{variance ? fmt(variance) : "—"}</td>
        </tr>)}</tbody>
        <tfoot><tr><td colSpan={2}>Total (active phases)</td><td className="num">{fmt(budgetTotal)}</td><td className="num">{fmt(sumMoney(rows.map(r => r.spent)))}</td><td /><td className="num">—</td></tr></tfoot>
      </table></div> : <EmptyState title="No phases to report" />}
    </SectionCard>

    <SectionCard title="Download CSV reports" description="Exports are scoped to your project. Financial values are unformatted numbers." className="mt-6">
      <ul className="grid gap-3 sm:grid-cols-2 xl:grid-cols-3">{exportsList.map(([kind, label, hint]) => <li key={kind}>
        <Link prefetch={false} href={`/api/exports/${kind}`} className="focus-ring group flex h-full items-start gap-3 rounded-xl border border-line p-4 transition-colors hover:border-brand hover:bg-brand-soft/40">
          <span className="grid h-10 w-10 shrink-0 place-items-center rounded-lg bg-surface-sunken text-muted group-hover:text-brand-ink"><FileSpreadsheet size={18} aria-hidden="true" /></span>
          <span className="min-w-0 flex-1"><span className="block font-medium text-ink">{label}</span><span className="block text-xs text-muted">{hint}</span></span>
          <Download size={16} aria-hidden="true" className="mt-1 text-subtle group-hover:text-brand-ink" />
        </Link>
      </li>)}</ul>
    </SectionCard>
  </>;
}
