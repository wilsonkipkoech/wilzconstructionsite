import Link from "next/link";
import { redirect } from "next/navigation";
import { Download, Plus } from "lucide-react";
import type { Prisma } from "@prisma/client";
import { PageHeading } from "@/components/page-heading";
import { Notice } from "@/components/notice";
import { RowActions } from "@/components/transaction-form";
import { PaymentStatusBadge } from "@/components/ui/badge";
import { Pagination, SortHeader, TableToolbar } from "@/components/ui/data-table";
import { EmptyState } from "@/components/ui/empty-state";
import { SearchInput, UrlSelect } from "@/components/ui/url-controls";
import { deleteMaterialAction, markAsPaidAction } from "@/app/actions";
import { getOwnedProject } from "@/lib/project";
import { formatMoney, materialTotal, paymentStatus, sumMoney } from "@/lib/money";
import { PAGE_SIZES, pageWindow, parseListParams, readParam, type RawSearchParams } from "@/lib/list-params";
import { prisma } from "@/lib/prisma";

const successMessages: Record<string, string> = {
  added: "Material added successfully.",
  updated: "Material updated successfully.",
};
const SORTS = ["date", "material", "phase", "quantity", "unitCost"] as const;
const orderBy: Record<(typeof SORTS)[number], (dir: "asc" | "desc") => Prisma.MaterialDeliveryOrderByWithRelationInput[]> = {
  date: dir => [{ date: dir }, { createdAt: dir }],
  material: dir => [{ material: dir }, { date: "desc" }],
  phase: dir => [{ phase: { order: dir } }, { date: "desc" }],
  quantity: dir => [{ quantity: dir }, { date: "desc" }],
  unitCost: dir => [{ unitCost: dir }, { date: "desc" }],
};

export const dynamic = "force-dynamic";
export default async function MaterialsPage({ searchParams }: { searchParams: Promise<RawSearchParams> }) {
  const project = await getOwnedProject();
  if (!project) redirect("/setup");
  const params = await searchParams;
  const list = parseListParams(params, { sorts: SORTS, defaultSort: "date" });
  const phaseFilter = readParam(params, "phase");
  const supplierFilter = readParam(params, "supplier");
  const where: Prisma.MaterialDeliveryWhereInput = {
    projectId: project.id,
    ...(list.q ? { material: { contains: list.q } } : {}),
    ...(phaseFilter ? { phaseId: phaseFilter } : {}),
    ...(supplierFilter === "none" ? { supplierId: null } : supplierFilter ? { supplierId: supplierFilter } : {}),
  };
  const [total, totals, phases, suppliers] = await Promise.all([
    prisma.materialDelivery.count({ where }),
    prisma.materialDelivery.findMany({ where, select: { quantity: true, unitCost: true } }),
    prisma.constructionPhase.findMany({ where: { projectId: project.id }, orderBy: { order: "asc" }, select: { id: true, name: true, archivedAt: true } }),
    prisma.supplier.findMany({ where: { projectId: project.id }, orderBy: { name: "asc" }, select: { id: true, name: true, archivedAt: true } }),
  ]);
  const win = pageWindow(list.page, list.pageSize, total);
  const materials = await prisma.materialDelivery.findMany({
    where,
    include: { phase: { select: { name: true } }, supplier: { select: { name: true } }, payments: { select: { amount: true } } },
    orderBy: orderBy[list.sort](list.dir),
    skip: win.skip,
    take: win.take,
  });
  const filteredTotal = sumMoney(totals.map(m => materialTotal(m.quantity, m.unitCost)));
  const filtered = Boolean(list.q || phaseFilter || supplierFilter);
  const sortProps = { sort: list.sort, dir: list.dir, pathname: "/materials", params };

  return <>
    <PageHeading title="Materials" description="Every material recorded for this project. Total cost is quantity × unit cost."
      breadcrumbs={[{ label: "Overview", href: "/" }, { label: "Materials" }]}
      action={{ href: "/materials/new", label: "Add material" }} />
    {params.success && <Notice kind="success">{successMessages[String(params.success)] ?? "Saved."}</Notice>}
    {params.error && <Notice kind="error">Something went wrong. Please try again.</Notice>}
    <section className="card overflow-hidden" aria-labelledby="materials-title">
      <h2 id="materials-title" className="sr-only">Material register</h2>
      <TableToolbar actions={<>
        <p className="text-sm text-muted">{filtered ? "Filtered total" : "Total"}: <strong className="text-ink tabular-nums">{formatMoney(filteredTotal, project.currency)}</strong></p>
        <Link prefetch={false} href="/api/exports/materials" className="btn btn-secondary btn-sm"><Download size={15} aria-hidden="true" />Export CSV</Link>
      </>}>
        <SearchInput params={params} label="Search materials" placeholder="Search material name…" />
        <UrlSelect params={params} name="phase" label="Filter by phase" options={[{ value: "", label: "All phases" }, ...phases.map(p => ({ value: p.id, label: p.archivedAt ? `${p.name} (archived)` : p.name }))]} />
        <UrlSelect params={params} name="supplier" label="Filter by supplier" options={[{ value: "", label: "All suppliers" }, { value: "none", label: "No supplier" }, ...suppliers.map(s => ({ value: s.id, label: s.archivedAt ? `${s.name} (archived)` : s.name }))]} />
        {filtered && <Link href="/materials" className="btn btn-ghost btn-sm">Clear filters</Link>}
      </TableToolbar>
      {materials.length ? <>
        <div className="table-wrap">
          <table className="data-table min-w-[860px]">
            <thead><tr>
              <SortHeader label="Material name" column="material" {...sortProps} />
              <SortHeader label="Phase" column="phase" {...sortProps} />
              <th scope="col">Supplier</th>
              <th scope="col">Qty per unit</th>
              <th scope="col" className="text-right">Total cost</th>
              <th scope="col">Payment</th>
              <th scope="col" className="hidden xl:table-cell">Notes</th>
              <th scope="col"><span className="sr-only">Actions</span></th>
            </tr></thead>
            <tbody>{materials.map(m => {
              const rowTotal = materialTotal(m.quantity, m.unitCost);
              const paid = sumMoney(m.payments.map(p => p.amount));
              return <tr key={m.id}>
                <td className="font-semibold text-ink">{m.material}</td>
                <td>{m.phase.name}</td>
                <td>{m.supplier?.name ?? <span className="text-subtle">—</span>}</td>
                {/* Unit cost × quantity per unit, e.g. "Ksh 1,500.00 × 26 per Pcs" */}
                <td className="whitespace-nowrap tabular-nums">{formatMoney(m.unitCost, project.currency)} <span className="text-subtle" aria-label="times">×</span> {m.quantity.toString()} <span className="text-muted">per {m.unit}</span></td>
                <td className="num font-semibold text-ink">{formatMoney(rowTotal, project.currency)}</td>
                <td><PaymentStatusBadge status={paymentStatus(rowTotal, paid)} /></td>
                <td className="hidden max-w-[220px] text-muted xl:table-cell"><span className="line-clamp-2" title={m.notes ?? undefined}>{m.notes ?? <span className="text-subtle">—</span>}</span></td>
                <td className="w-12 py-2"><RowActions kind="material" editHref={`/materials/${m.id}/edit`} name={m.material} warning={m.payments.length ? `${m.payments.length} linked payment record(s) will also be deleted.` : undefined} onDelete={deleteMaterialAction.bind(null, m.id)}
                  {...(rowTotal.gt(paid) ? { onMarkPaid: markAsPaidAction.bind(null, "material", m.id), due: formatMoney(rowTotal.sub(paid), project.currency) } : {})} /></td>
              </tr>;
            })}</tbody>
          </table>
        </div>
        <div className="flex flex-col items-stretch sm:flex-row sm:items-center">
          <div className="flex-1"><Pagination pathname="/materials" params={params} page={win.page} pageCount={win.pageCount} from={win.from} to={win.to} total={total} noun="materials" /></div>
          <div className="flex justify-center border-t border-line px-4 py-3 sm:border-l"><UrlSelect params={params} name="size" label="Rows per page" hideLabel={false} options={PAGE_SIZES.map(s => ({ value: s === 10 ? "" : String(s), label: String(s) }))} /></div>
        </div>
      </> : filtered
        ? <EmptyState variant="no-results" title="No materials match your filters" description="Try a different search term or clear the filters." action={<Link href="/materials" className="btn btn-secondary btn-sm">Clear filters</Link>} />
        : <EmptyState title="No materials yet" description="Record cement, sand, steel and other deliveries to track project spend." action={<Link href="/materials/new" className="btn btn-primary btn-sm"><Plus size={16} aria-hidden="true" />Add material</Link>} />}
    </section>
  </>;
}
