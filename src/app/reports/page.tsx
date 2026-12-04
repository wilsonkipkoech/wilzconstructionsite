import Link from "next/link";
import { redirect } from "next/navigation";
import { AppShell } from "@/components/app-shell";
import { PageHeading } from "@/components/page-heading";
import { getOwnedProject } from "@/lib/project";
import { formatMoney, materialTotal, phaseSpend, phaseVariance, sumMoney } from "@/lib/money";
import { prisma } from "@/lib/prisma";

export const dynamic = "force-dynamic";
const exports = [
  ["materials", "Materials register"], ["expenses", "Miscellaneous expenses"],
  ["costs", "All incurred costs"], ["payments", "Payments"],
  ["phase-variance", "Phase budget variance"],
];
export default async function ReportsPage() {
  const project = await getOwnedProject();
  if (!project) redirect("/setup");
  const [materials, expenses, phases, materialPayments, expensePayments] = await Promise.all([
    prisma.materialDelivery.findMany({ where: { projectId: project.id } }),
    prisma.expense.findMany({ where: { projectId: project.id } }),
    prisma.constructionPhase.findMany({ where: { projectId: project.id, archivedAt: null }, orderBy: { order: "asc" } }),
    prisma.materialPayment.findMany({ where: { delivery: { projectId: project.id } } }),
    prisma.expensePayment.findMany({ where: { expense: { projectId: project.id } } }),
  ]);
  const materialsTotal = sumMoney(materials.map(m => materialTotal(m.quantity,m.unitCost)));
  const expenseTotal = sumMoney(expenses.map(e => e.amount));
  const totalPaid = sumMoney([...materialPayments.map(p => p.amount), ...expensePayments.map(p => p.amount)]);
  const totalSpend = materialsTotal.add(expenseTotal);
  return <AppShell active="/reports"><PageHeading title="Reports" description="Project costs and payment summaries based on recorded transactions." />
    <div className="mb-5 grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
      {[{ label: "Project spend", amount: totalSpend }, { label: "Materials", amount: materialsTotal }, { label: "Miscellaneous", amount: expenseTotal }, { label: "Paid / outstanding", amount: totalPaid }].map(({ label, amount }) => <div key={label} className="card p-4"><p className="text-sm text-gray-600">{label}</p><p className="mt-2 text-xl font-bold">{formatMoney(amount, project.currency)}</p>{label === "Paid / outstanding" && <p className="mt-1 text-xs text-gray-500">{formatMoney(totalSpend.sub(totalPaid), project.currency)} outstanding</p>}</div>)}
    </div>
    <section className="card mb-5 p-4 sm:p-5"><h2 className="mb-4 font-bold">Phase budget vs actual</h2>
      {phases.length ? <div className="table-wrap"><table className="w-full text-left text-sm"><thead className="text-xs uppercase text-gray-500"><tr><th className="pb-3 pr-4">Phase</th><th className="pb-3 pr-4 text-right">Budget</th><th className="pb-3 pr-4 text-right">Spent</th><th className="pb-3 text-right">Variance</th></tr></thead><tbody>{phases.map(phase => {
        const spent = phaseSpend(materials.filter(m => m.phaseId === phase.id).map(m => materialTotal(m.quantity,m.unitCost)), expenses.filter(e => e.phaseId === phase.id).map(e => e.amount));
        const variance = phase.budget ? phaseVariance(phase.budget, spent) : null;
        return <tr key={phase.id} className="border-t"><td className="py-3 pr-4 font-medium">{phase.name}</td><td className="py-3 pr-4 text-right">{phase.budget ? formatMoney(phase.budget, project.currency) : "Not set"}</td><td className="py-3 pr-4 text-right">{formatMoney(spent, project.currency)}</td><td className={`py-3 text-right font-semibold ${variance?.lt(0) ? "text-red-700" : ""}`}>{variance ? formatMoney(variance, project.currency) : "—"}</td></tr>;
      })}</tbody></table></div> : <p className="text-sm text-gray-600">No phases to report.</p>}
    </section>
    <section className="card p-4 sm:p-5"><h2 className="mb-1 font-bold">Download CSV reports</h2><p className="mb-4 text-sm text-gray-600">Exports are scoped to your current project. Financial values are unformatted numeric amounts.</p><div className="grid gap-2 sm:grid-cols-2 lg:grid-cols-3">{exports.map(([kind,label]) => <Link className="btn-secondary focus-ring flex items-center justify-between" href={`/api/exports/${kind}`} key={kind}>{label}<span aria-hidden="true">↓</span></Link>)}</div></section>
  </AppShell>;
}
