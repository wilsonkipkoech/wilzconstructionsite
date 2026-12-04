import Link from "next/link";
import { redirect } from "next/navigation";
import { ArrowDownRight, ArrowUpRight, CircleAlert, Plus, Wallet } from "lucide-react";
import { AppShell } from "@/components/app-shell";
import { PageHeading } from "@/components/page-heading";
import { getOwnedProject } from "@/lib/project";
import { budgetUsed, formatMoney, materialTotal, phaseSpend, projectSpend, remainingBudget, sumMoney } from "@/lib/money";
import { prisma } from "@/lib/prisma";

export const dynamic = "force-dynamic";

function Metric({ label, value, caption, icon: Icon, tone = "dark" }: { label: string; value: string; caption: string; icon: React.ElementType; tone?: string }) {
  return <article className="card p-4 sm:p-5">
    <div className="flex items-start justify-between gap-2"><p className="text-sm font-medium text-[#64727a]">{label}</p><span className={`grid h-9 w-9 place-items-center rounded-lg ${tone}`}><Icon size={18} /></span></div>
    <p className="mt-4 break-words text-2xl font-bold tracking-tight sm:text-[28px]">{value}</p><p className="mt-1 text-xs text-[#64727a]">{caption}</p>
  </article>;
}

export default async function DashboardPage() {
  const project = await getOwnedProject();
  if (!project) redirect("/setup");
  const [materials, expenses, phases] = await Promise.all([
    prisma.materialDelivery.findMany({ where: { projectId: project.id }, include: { payments: true, phase: true, supplier: true }, orderBy: { date: "desc" } }),
    prisma.expense.findMany({ where: { projectId: project.id }, include: { payments: true, phase: true }, orderBy: { date: "desc" } }),
    prisma.constructionPhase.findMany({ where: { projectId: project.id, archivedAt: null }, orderBy: { order: "asc" } }),
  ]);
  const materialSpend = sumMoney(materials.map(m => materialTotal(m.quantity, m.unitCost)));
  const expenseSpend = sumMoney(expenses.map(e => e.amount));
  const spent = projectSpend([materialSpend], [expenseSpend]);
  const paid = sumMoney([...materials.flatMap(m => m.payments.map(p => p.amount)), ...expenses.flatMap(e => e.payments.map(p => p.amount))]);
  const outstanding = spent.sub(paid);
  const budgetPercentValue = budgetUsed(spent, project.budget);
  const budgetPercent = budgetPercentValue?.toNumber() ?? null;
  const activePhase = phases.find(p => p.status === "IN_PROGRESS") ?? phases.find(p => p.status === "NOT_STARTED");
  const recent = [
    ...materials.map(m => ({ id: m.id, date: m.date, label: m.material, kind: "Material", amount: materialTotal(m.quantity, m.unitCost) })),
    ...expenses.map(e => ({ id: e.id, date: e.date, label: e.description, kind: "Expense", amount: e.amount })),
  ].sort((a, b) => b.date.getTime() - a.date.getTime()).slice(0, 6);
  const overallProgress = phases.length ? Math.round(phases.reduce((total, phase) => total + Number(phase.progress), 0) / phases.length) : 0;

  return <AppShell active="/">
    <PageHeading title="Project overview" description={`${project.name}${project.location ? ` · ${project.location}` : ""}`} action={{ href: "/materials/new", label: "Add transaction" }} />
    {project.isDemo && <div className="mb-5 rounded-xl border border-amber-200 bg-amber-50 px-4 py-3 text-sm text-amber-950"><strong>Demo project.</strong> Demo prices are examples only and are not current Kenyan market prices.</div>}
    <section aria-label="Project financial summary" className="grid grid-cols-1 gap-3 sm:grid-cols-2 xl:grid-cols-4">
      <Metric label="Project budget" value={formatMoney(project.budget, project.currency)} caption="Set in project settings" icon={Wallet} tone="bg-orange-100 text-orange-800" />
      <Metric label="Total spent" value={formatMoney(spent, project.currency)} caption="Materials + expenses (not payments)" icon={ArrowUpRight} tone="bg-blue-100 text-blue-800" />
      <Metric label="Budget remaining" value={formatMoney(remainingBudget(project.budget, spent), project.currency)} caption={budgetPercent === null ? "Budget not set" : `${budgetPercent.toFixed(1)}% used`} icon={ArrowDownRight} tone="bg-green-100 text-green-800" />
      <Metric label="Paid / outstanding" value={formatMoney(paid, project.currency)} caption={`${formatMoney(outstanding, project.currency)} still due`} icon={CircleAlert} tone="bg-amber-100 text-amber-900" />
    </section>
    <section className="mt-5 grid gap-5 lg:grid-cols-[1.3fr_0.7fr]">
      <div className="card p-5">
        <div className="mb-5 flex items-center justify-between gap-2"><div><h2 className="font-bold">Budget progress</h2><p className="mt-1 text-sm text-[#64727a]">{budgetPercent === null ? "Set a budget to track project spending." : `Spent ${formatMoney(spent, project.currency)} of ${formatMoney(project.budget, project.currency)}`}</p></div><span className="rounded-full bg-gray-100 px-3 py-1 text-sm font-bold">{budgetPercent === null ? "Not set" : `${budgetPercent.toFixed(1)}%`}</span></div>
        <div className="h-3 overflow-hidden rounded-full bg-gray-100"><div className={`h-full rounded-full ${budgetPercent !== null && budgetPercent >= 100 ? "bg-red-500" : budgetPercent !== null && budgetPercent >= 80 ? "bg-amber-500" : "bg-[#e88735]"}`} style={{ width: `${Math.min(budgetPercent ?? 0, 100)}%` }} /></div>
        <div className="mt-6 grid gap-3 sm:grid-cols-2">
          <div className="rounded-xl bg-[#f7f8f7] p-4"><p className="text-sm text-[#64727a]">Materials</p><p className="mt-1 text-xl font-bold">{formatMoney(materialSpend, project.currency)}</p></div>
          <div className="rounded-xl bg-[#f7f8f7] p-4"><p className="text-sm text-[#64727a]">Expenses</p><p className="mt-1 text-xl font-bold">{formatMoney(expenseSpend, project.currency)}</p></div>
        </div>
      </div>
      <div className="card p-5">
        <h2 className="font-bold">Current phase</h2>
        {activePhase ? <><p className="mt-4 text-xl font-bold">{activePhase.name}</p><div className="mt-3 flex items-center justify-between text-sm"><span>{Number(activePhase.progress)}% complete</span><span>{activePhase.status.replaceAll("_", " ")}</span></div><div className="mt-2 h-2 overflow-hidden rounded-full bg-gray-100"><div className="h-full rounded-full bg-[#e88735]" style={{ width: `${Number(activePhase.progress)}%` }} /></div><Link className="mt-4 inline-block text-sm font-semibold text-[#a85312] underline" href="/phases">Update phase progress</Link></> : <p className="mt-4 text-sm text-gray-600">No active phase selected.</p>}
        <div className="mt-6 border-t pt-4"><div className="flex justify-between"><span className="text-sm text-[#64727a]">Overall project progress</span><strong>{overallProgress}%</strong></div><div className="mt-2 h-2 overflow-hidden rounded-full bg-gray-100"><div className="h-full rounded-full bg-green-600" style={{ width: `${overallProgress}%` }} /></div></div>
      </div>
    </section>
    <section className="mt-5 grid gap-5 lg:grid-cols-[1.3fr_0.7fr]">
      <div className="card p-5">
        <div className="mb-4 flex items-center justify-between"><h2 className="font-bold">Spending by phase</h2><Link href="/reports" className="text-sm font-semibold text-[#a85312] underline">View reports</Link></div>
        <div className="space-y-4">{phases.slice(0, 7).map(phase => {
          const phaseMaterials = sumMoney(materials.filter(m => m.phaseId === phase.id).map(m => materialTotal(m.quantity, m.unitCost)));
          const phaseExpenses = sumMoney(expenses.filter(e => e.phaseId === phase.id).map(e => e.amount));
          const phaseTotal = phaseSpend([phaseMaterials], [phaseExpenses]);
          const percent = phase.budget && phase.budget.gt(0) ? Math.min(phaseTotal.div(phase.budget).mul(100).toNumber(), 100) : null;
          const warned = percent !== null && percent >= 80;
          return <div key={phase.id}><div className="mb-1 flex justify-between gap-3 text-sm"><span className="truncate font-medium">{phase.name}</span><span className={warned ? "font-bold text-amber-800" : "text-[#64727a]"}>{formatMoney(phaseTotal, project.currency)}{phase.budget ? ` / ${formatMoney(phase.budget, project.currency)}` : ""}</span></div><div className="h-2 overflow-hidden rounded-full bg-gray-100"><div className={`h-full rounded-full ${percent !== null && percent >= 100 ? "bg-red-500" : warned ? "bg-amber-500" : "bg-[#e88735]"}`} style={{ width: `${percent ?? 0}%` }} /></div></div>;
        })}</div>
        {!phases.length && <p className="text-sm text-gray-500">Add construction phases to track progress.</p>}
      </div>
      <div className="card p-5">
        <div className="mb-4 flex items-center justify-between"><h2 className="font-bold">Quick actions</h2><Plus size={18} /></div>
        <div className="grid gap-2">
          {[["/materials/new", "Add material delivery"], ["/expenses/new", "Add expense"], ["/payments", "Record a payment"], ["/phases", "Update phase progress"]].map(([href, label]) => <Link key={href} href={href} className="focus-ring flex min-h-11 items-center justify-between rounded-lg border px-3 text-sm font-semibold hover:bg-gray-50">{label}<span aria-hidden="true">→</span></Link>)}
        </div>
      </div>
    </section>
    <section className="card mt-5 p-5">
      <div className="mb-4 flex items-center justify-between"><h2 className="font-bold">Recent costs</h2><Link href="/materials" className="text-sm font-semibold text-[#a85312] underline">All transactions</Link></div>
      {recent.length ? <div className="table-wrap"><table className="w-full text-left text-sm"><thead className="text-xs uppercase text-gray-500"><tr><th className="pb-3 pr-4">Date</th><th className="pb-3 pr-4">Description</th><th className="pb-3 pr-4">Type</th><th className="pb-3 text-right">Amount</th></tr></thead><tbody>{recent.map(item => <tr key={item.id} className="border-t"><td className="py-3 pr-4 whitespace-nowrap">{item.date.toISOString().slice(0, 10)}</td><td className="py-3 pr-4 font-medium">{item.label}</td><td className="py-3 pr-4">{item.kind}</td><td className="py-3 text-right font-semibold">{formatMoney(item.amount, project.currency)}</td></tr>)}</tbody></table></div> : <div className="rounded-xl bg-gray-50 py-8 text-center text-sm text-gray-600">No costs recorded yet. Start by adding a material or expense.</div>}
    </section>
  </AppShell>;
}
