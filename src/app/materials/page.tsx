import Link from "next/link";
import { AppShell } from "@/components/app-shell";
import { PageHeading } from "@/components/page-heading";
import { Notice } from "@/components/notice";
import { MaterialForm } from "@/components/transaction-form";
import { getOwnedProject } from "@/lib/project";
import { formatMoney, materialTotal, sumMoney } from "@/lib/money";
import { prisma } from "@/lib/prisma";
import { redirect } from "next/navigation";

export const dynamic = "force-dynamic";
export default async function MaterialsPage({ searchParams }: { searchParams: Promise<{ error?: string; success?: string; q?: string }> }) {
  const project = await getOwnedProject();
  if (!project) redirect("/setup");
  const params = await searchParams;
  const search = params.q?.trim();
  const [materials, phases] = await Promise.all([
    prisma.materialDelivery.findMany({
      where: { projectId: project.id, ...(search ? { material: { contains: search } } : {}) },
      include: { phase: true, supplier: true, payments: true },
      orderBy: [{ date: "desc" }, { createdAt: "desc" }],
    }),
    prisma.constructionPhase.findMany({ where: { projectId: project.id, archivedAt: null }, orderBy: { order: "asc" } }),
  ]);
  return <AppShell active="/materials">
    <PageHeading title="Materials" description="Record deliveries once; totals and balances are calculated automatically." action={{ href: "/materials/new", label: "Add delivery" }} />
    {params.success && <Notice kind="success">Material delivery saved.</Notice>}
    {params.error && <Notice kind="error">{params.error === "overpayment" ? "Initial payment cannot exceed the delivery total." : params.error === "confirm" ? "High-value delivery needs review. Confirm the details and submit again." : "Check the required fields, phase, supplier, and amounts."}</Notice>}
    <form className="mb-4 flex gap-2" method="get"><label className="sr-only" htmlFor="material-search">Search materials</label><input id="material-search" name="q" defaultValue={search} className="form-control max-w-sm" placeholder="Search material names" /><button className="btn-secondary">Search</button>{search && <Link className="self-center text-sm underline" href="/materials">Clear</Link>}</form>
    <div className="card p-4 sm:p-5"><h2 className="mb-4 font-bold">Material register <span className="font-normal text-gray-500">({materials.length})</span></h2>
      {materials.length ? <div className="table-wrap"><table className="w-full text-left text-sm"><thead className="text-xs uppercase text-gray-500"><tr><th className="pb-3 pr-4">Date</th><th className="pb-3 pr-4">Material</th><th className="pb-3 pr-4">Phase / supplier</th><th className="pb-3 pr-4 text-right">Total</th><th className="pb-3 pr-4 text-right">Paid</th><th className="pb-3 text-right">Due</th></tr></thead><tbody>{materials.map(m => {
        const total = materialTotal(m.quantity, m.unitCost);
        const paid = sumMoney(m.payments.map(p => p.amount));
        return <tr key={m.id} className="border-t"><td className="whitespace-nowrap py-3 pr-4">{m.date.toISOString().slice(0, 10)}</td><td className="py-3 pr-4"><span className="font-semibold">{m.material}</span><span className="block text-xs text-gray-500">{m.quantity.toString()} {m.unit} × {formatMoney(m.unitCost, project.currency)}</span></td><td className="py-3 pr-4"><span>{m.phase.name}</span><span className="block text-xs text-gray-500">{m.supplier?.name ?? "No supplier"}</span></td><td className="whitespace-nowrap py-3 pr-4 text-right">{formatMoney(total, project.currency)}</td><td className="whitespace-nowrap py-3 pr-4 text-right">{formatMoney(paid, project.currency)}</td><td className="whitespace-nowrap py-3 text-right font-semibold">{formatMoney(total.sub(paid), project.currency)}</td></tr>;
      })}</tbody></table></div> : <div className="rounded-xl bg-gray-50 px-4 py-8 text-center text-sm text-gray-600">{search ? "No materials match this search." : "No material deliveries yet."}</div>}
    </div>
    <section className="mt-6"><h2 className="mb-3 text-lg font-bold">Quick add material</h2><MaterialForm phases={phases.map(({ id, name, status }) => ({ id, name, status }))} suppliers={project.suppliers.map(({ id, name }) => ({ id, name }))} threshold={project.highValueThreshold.toString()} /></section>
  </AppShell>;
}
