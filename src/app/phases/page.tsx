import { redirect } from "next/navigation";
import { AppShell } from "@/components/app-shell";
import { PageHeading } from "@/components/page-heading";
import { Notice } from "@/components/notice";
import { ProgressForm } from "@/components/transaction-form";
import { getOwnedProject } from "@/lib/project";
import { formatMoney, materialTotal, phaseSpend } from "@/lib/money";
import { prisma } from "@/lib/prisma";
import { archivePhaseAction, createPhaseAction, updatePhaseDetailsAction } from "@/app/actions";

export const dynamic = "force-dynamic";
export default async function PhasesPage({ searchParams }: { searchParams: Promise<{ error?: string; success?: string }> }) {
  const project = await getOwnedProject();
  if (!project) redirect("/setup");
  const params = await searchParams;
  const [phases, materials, expenses] = await Promise.all([
    prisma.constructionPhase.findMany({ where: { projectId: project.id, archivedAt: null }, orderBy: { order: "asc" } }),
    prisma.materialDelivery.findMany({ where: { projectId: project.id } }),
    prisma.expense.findMany({ where: { projectId: project.id } }),
  ]);
  return <AppShell active="/phases"><PageHeading title="Construction phases" description="Monitor site progress and phase budgets." />
    {params.success && <Notice kind="success">{params.success === "created" ? "Phase added." : params.success === "archived" ? "Phase archived; its historical transactions remain linked." : "Phase update recorded."}</Notice>}
    {params.error && <Notice kind="error">Select a valid phase and progress between 0 and 100%.</Notice>}
    <div className="grid gap-3 md:grid-cols-2">{phases.map(phase => {
      const spend = phaseSpend(
        materials.filter(m => m.phaseId === phase.id).map(m => materialTotal(m.quantity, m.unitCost)),
        expenses.filter(e => e.phaseId === phase.id).map(e => e.amount),
      );
      const used = phase.budget && phase.budget.gt(0) ? spend.div(phase.budget).mul(100).toNumber() : null;
      const attention = used !== null && used >= 90 && Number(phase.progress) < 80;
      return <article className="card p-4 sm:p-5" key={phase.id}>
        <div className="flex items-start justify-between gap-3"><div><h2 className="font-bold">{phase.order + 1}. {phase.name}</h2><span className="mt-1 inline-block rounded-full bg-gray-100 px-2.5 py-1 text-xs">{phase.status.replaceAll("_", " ")}</span></div><strong className="text-lg">{Number(phase.progress)}%</strong></div>
        <div className="mt-3 h-2 overflow-hidden rounded-full bg-gray-100"><div className="h-full rounded-full bg-[#e88735]" style={{ width: `${Number(phase.progress)}%` }} /></div>
        <div className="mt-3 flex flex-wrap items-center justify-between gap-2 text-sm"><span>{formatMoney(spend, project.currency)} spent</span><span>{phase.budget ? `${formatMoney(phase.budget, project.currency)} budget` : "Budget not set"}</span></div>
        {attention && <p className="mt-2 text-sm font-semibold text-amber-800">Attention required: spend is at least 90% of budget while progress is below 80%.</p>}
        <details className="mt-4 border-t pt-3"><summary className="cursor-pointer text-sm font-semibold text-[#a85312]">Edit phase details</summary>
          <form action={updatePhaseDetailsAction} className="mt-3 grid gap-2 sm:grid-cols-2"><input type="hidden" name="phaseId" value={phase.id} /><label className="text-xs font-semibold">Phase name<input className="form-control mt-1" name="name" defaultValue={phase.name} required /></label><label className="text-xs font-semibold">Budget (KES)<input className="form-control mt-1" name="budget" type="number" step="0.01" min="0" defaultValue={phase.budget?.toString() ?? ""} /></label><button className="btn-secondary text-sm sm:col-span-2">Save phase details</button></form>
          <form action={archivePhaseAction} className="mt-2"><input type="hidden" name="phaseId" value={phase.id} /><button className="min-h-10 text-sm text-red-700 underline">Archive phase (keep history)</button></form>
        </details>
      </article>;
    })}</div>
    <section className="mt-6"><h2 className="mb-3 text-lg font-bold">Update progress</h2><ProgressForm phases={phases.map(({ id, name, status }) => ({ id, name, status }))} /></section>
    <section className="mt-6 card p-4 sm:p-5"><h2 className="mb-3 font-bold">Add construction phase</h2><form action={createPhaseAction} className="grid gap-3 sm:grid-cols-2"><label className="text-sm font-semibold">Phase name<input className="form-control mt-1.5" name="name" maxLength={120} required /></label><label className="text-sm font-semibold">Budget (KES, optional)<input className="form-control mt-1.5" name="budget" type="number" step="0.01" min="0" /></label><button className="btn-secondary sm:col-span-2">Add phase</button></form></section>
  </AppShell>;
}
