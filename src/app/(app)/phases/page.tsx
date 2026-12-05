import { redirect } from "next/navigation";
import { AlertTriangle, Building2, Pencil } from "lucide-react";
import { PageHeading } from "@/components/page-heading";
import { Notice } from "@/components/notice";
import { ProgressForm } from "@/components/transaction-form";
import { Badge, PhaseStatusBadge } from "@/components/ui/badge";
import { SectionCard } from "@/components/ui/card";
import { EmptyState } from "@/components/ui/empty-state";
import { NewPhaseForm, PhaseDetailsForms } from "@/components/project-forms";
import { ProgressBar } from "@/components/ui/progress";
import { getOwnedProject } from "@/lib/project";
import { formatMoney, materialTotal, phaseSpend } from "@/lib/money";
import { prisma } from "@/lib/prisma";

export const dynamic = "force-dynamic";
export default async function PhasesPage({ searchParams }: { searchParams: Promise<{ error?: string; success?: string }> }) {
  const project = await getOwnedProject();
  if (!project) redirect("/setup");
  const params = await searchParams;
  const [phases, materials, expenses] = await Promise.all([
    prisma.constructionPhase.findMany({ where: { projectId: project.id, archivedAt: null }, orderBy: { order: "asc" } }),
    prisma.materialDelivery.findMany({ where: { projectId: project.id }, select: { phaseId: true, quantity: true, unitCost: true } }),
    prisma.expense.findMany({ where: { projectId: project.id }, select: { phaseId: true, amount: true } }),
  ]);
  const fmt = (n: Parameters<typeof formatMoney>[0]) => formatMoney(n, project.currency);
  return <>
    <PageHeading title="Construction phases" description="Monitor site progress and phase budgets." breadcrumbs={[{ label: "Overview", href: "/" }, { label: "Construction phases" }]} />
    {params.success && <Notice kind="success">{params.success === "created" ? "Phase added." : params.success === "archived" ? "Phase archived; its historical transactions remain linked." : "Phase update recorded."}</Notice>}
    {params.error && <Notice kind="error">Check the phase details. Progress must be between 0 and 100%, and budgets must be valid amounts.</Notice>}

    <div className="grid gap-6 xl:grid-cols-[minmax(0,1fr)_380px]">
      <section aria-label="Phases" className="min-w-0">
        {phases.length ? <ul className="grid gap-4 md:grid-cols-2">{phases.map(phase => {
          const spend = phaseSpend(materials.filter(m => m.phaseId === phase.id).map(m => materialTotal(m.quantity, m.unitCost)), expenses.filter(e => e.phaseId === phase.id).map(e => e.amount));
          const used = phase.budget && phase.budget.gt(0) ? spend.div(phase.budget).mul(100).toNumber() : null;
          const attention = used !== null && used >= 90 && Number(phase.progress) < 80;
          return <li key={phase.id} className="card flex flex-col p-5">
            <div className="flex items-start justify-between gap-3">
              <div className="min-w-0"><p className="text-xs font-medium text-subtle">Phase {phase.order + 1}</p><h2 className="mt-0.5 truncate font-semibold text-ink" title={phase.name}>{phase.name}</h2></div>
              <PhaseStatusBadge status={phase.status} />
            </div>
            <div className="mt-4 flex items-baseline justify-between text-sm"><span className="text-muted">Progress</span><strong className="text-lg text-ink">{Number(phase.progress)}%</strong></div>
            <ProgressBar value={Number(phase.progress)} label={`${phase.name} progress`} className="mt-1.5" />
            <dl className="mt-4 grid grid-cols-2 gap-3 rounded-xl bg-surface-muted p-3 text-sm">
              <div><dt className="text-xs text-muted">Spent</dt><dd className="font-semibold text-ink tabular-nums">{fmt(spend)}</dd></div>
              <div><dt className="text-xs text-muted">Budget</dt><dd className="font-semibold text-ink tabular-nums">{phase.budget ? fmt(phase.budget) : <span className="font-normal text-subtle">Not set</span>}</dd></div>
            </dl>
            {used !== null && <div className="mt-3 flex items-center gap-2 text-xs"><ProgressBar value={used} label={`${phase.name} budget used`} tone="auto" size="sm" /><span className="whitespace-nowrap text-muted tabular-nums">{used.toFixed(0)}% used</span></div>}
            {attention && <p className="mt-3 flex gap-2 rounded-xl bg-warning-soft p-3 text-xs text-warning"><AlertTriangle size={15} className="shrink-0" aria-hidden="true" /><span><strong>Attention:</strong> spend is at least 90% of budget while progress is below 80%.</span></p>}
            <details className="group mt-4 border-t border-line pt-3">
              <summary className="focus-ring inline-flex cursor-pointer list-none items-center gap-1.5 rounded text-sm font-semibold text-brand-ink"><Pencil size={14} aria-hidden="true" />Edit phase</summary>
              <PhaseDetailsForms id={phase.id} name={phase.name} budget={phase.budget?.toString() ?? ""} currency={project.currency} />
            </details>
          </li>;
        })}</ul> : <div className="card"><EmptyState icon={Building2} title="No active phases" description="Add a construction phase to start tracking progress." /></div>}
      </section>

      <div className="min-w-0 space-y-6 xl:sticky xl:top-24 xl:self-start">
        {phases.length > 0 && <SectionCard title="Update progress" description="Log a site update for one phase.">
          <ProgressForm phases={phases.map(({ id, name, status, progress }) => ({ id, name, status, progress: Number(progress) }))} />
        </SectionCard>}
        <SectionCard title="Add construction phase" description={<>New phases are added to the end of the list. <Badge tone="neutral" dot={false}>{phases.length} active</Badge></>}>
          <NewPhaseForm currency={project.currency} />
        </SectionCard>
      </div>
    </div>
  </>;
}
