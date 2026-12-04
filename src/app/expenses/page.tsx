import Link from "next/link";
import { redirect } from "next/navigation";
import { AppShell } from "@/components/app-shell";
import { PageHeading } from "@/components/page-heading";
import { Notice } from "@/components/notice";
import { ExpenseForm } from "@/components/transaction-form";
import { getOwnedProject } from "@/lib/project";
import { formatMoney, sumMoney } from "@/lib/money";
import { prisma } from "@/lib/prisma";

export const dynamic = "force-dynamic";
export default async function ExpensesPage({ searchParams }: { searchParams: Promise<{ error?: string; success?: string; q?: string }> }) {
  const project = await getOwnedProject();
  if (!project) redirect("/setup");
  const params = await searchParams;
  const search = params.q?.trim();
  const [expenses, phases] = await Promise.all([
    prisma.expense.findMany({ where: { projectId: project.id, ...(search ? { description: { contains: search } } : {}) }, include: { phase: true, payments: true }, orderBy: { date: "desc" } }),
    prisma.constructionPhase.findMany({ where: { projectId: project.id, archivedAt: null }, orderBy: { order: "asc" } }),
  ]);
  return <AppShell active="/expenses">
    <PageHeading title="Expenses" description="Track labour, transport, and other project costs." action={{ href: "/expenses/new", label: "Add expense" }} />
    {params.success && <Notice kind="success">Expense saved.</Notice>}
    {params.error && <Notice kind="error">{params.error === "overpayment" ? "Initial payment cannot exceed the expense amount." : params.error === "confirm" ? "High-value expense needs review. Confirm the details and submit again." : "Check the required fields, phase, and amounts."}</Notice>}
    <form className="mb-4 flex gap-2" method="get"><label className="sr-only" htmlFor="expense-search">Search expenses</label><input id="expense-search" name="q" defaultValue={search} className="form-control max-w-sm" placeholder="Search expenses" /><button className="btn-secondary">Search</button>{search && <Link className="self-center text-sm underline" href="/expenses">Clear</Link>}</form>
    <div className="card p-4 sm:p-5"><h2 className="mb-4 font-bold">Expense register <span className="font-normal text-gray-500">({expenses.length})</span></h2>
      {expenses.length ? <div className="table-wrap"><table className="w-full text-left text-sm"><thead className="text-xs uppercase text-gray-500"><tr><th className="pb-3 pr-4">Date</th><th className="pb-3 pr-4">Description</th><th className="pb-3 pr-4">Category / phase</th><th className="pb-3 pr-4 text-right">Amount</th><th className="pb-3 pr-4 text-right">Paid</th><th className="pb-3 text-right">Due</th></tr></thead><tbody>{expenses.map(e => { const paid = sumMoney(e.payments.map(p => p.amount)); return <tr key={e.id} className="border-t"><td className="whitespace-nowrap py-3 pr-4">{e.date.toISOString().slice(0, 10)}</td><td className="py-3 pr-4 font-semibold">{e.description}<span className="block text-xs font-normal text-gray-500">{e.payee ?? ""}</span></td><td className="py-3 pr-4">{(e.customCategory || e.category.replaceAll("_", " ")).toLowerCase()}<span className="block text-xs text-gray-500">{e.phase?.name ?? "Unassigned"}</span></td><td className="whitespace-nowrap py-3 pr-4 text-right">{formatMoney(e.amount, project.currency)}</td><td className="whitespace-nowrap py-3 pr-4 text-right">{formatMoney(paid, project.currency)}</td><td className="whitespace-nowrap py-3 text-right font-semibold">{formatMoney(e.amount.sub(paid), project.currency)}</td></tr>; })}</tbody></table></div> : <div className="rounded-xl bg-gray-50 px-4 py-8 text-center text-sm text-gray-600">{search ? "No expenses match this search." : "No expenses recorded yet."}</div>}
    </div>
    <section className="mt-6"><h2 className="mb-3 text-lg font-bold">Quick add expense</h2><ExpenseForm phases={phases.map(({ id, name, status }) => ({ id, name, status }))} threshold={project.highValueThreshold.toString()} /></section>
  </AppShell>;
}
