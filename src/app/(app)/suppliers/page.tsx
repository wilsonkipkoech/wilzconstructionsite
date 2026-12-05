import Link from "next/link";
import { redirect } from "next/navigation";
import { Plus, Truck } from "lucide-react";
import type { Prisma } from "@prisma/client";
import { PageHeading } from "@/components/page-heading";
import { Notice } from "@/components/notice";
import { RowActions } from "@/components/transaction-form";
import { Badge } from "@/components/ui/badge";
import { Pagination, SortHeader, TableToolbar } from "@/components/ui/data-table";
import { EmptyState } from "@/components/ui/empty-state";
import { SearchInput, UrlSelect } from "@/components/ui/url-controls";
import { deleteSupplierAction, setSupplierArchivedAction } from "@/app/actions";
import { getOwnedProject } from "@/lib/project";
import { formatMoney, materialTotal, sumMoney } from "@/lib/money";
import { pageWindow, parseListParams, readParam, type RawSearchParams } from "@/lib/list-params";
import { prisma } from "@/lib/prisma";

const successMessages: Record<string, string> = { added: "Supplier added successfully.", updated: "Supplier updated successfully." };

export const dynamic = "force-dynamic";
export default async function SuppliersPage({ searchParams }: { searchParams: Promise<RawSearchParams> }) {
  const project = await getOwnedProject();
  if (!project) redirect("/setup");
  const params = await searchParams;
  const list = parseListParams(params, { sorts: ["name", "createdAt"] as const, defaultSort: "name", defaultDir: "asc" });
  const status = readParam(params, "status");
  const where: Prisma.SupplierWhereInput = {
    projectId: project.id,
    ...(list.q ? { name: { contains: list.q } } : {}),
    ...(status === "active" ? { archivedAt: null } : status === "archived" ? { archivedAt: { not: null } } : {}),
  };
  const total = await prisma.supplier.count({ where });
  const win = pageWindow(list.page, list.pageSize, total);
  const suppliers = await prisma.supplier.findMany({
    where,
    include: { materials: { select: { quantity: true, unitCost: true, payments: { select: { amount: true } } } } },
    orderBy: list.sort === "name" ? { name: list.dir } : { createdAt: list.dir },
    skip: win.skip,
    take: win.take,
  });
  const filtered = Boolean(list.q || status);
  const fmt = (n: Parameters<typeof formatMoney>[0]) => formatMoney(n, project.currency);

  return <>
    <PageHeading title="Suppliers" description="Who you buy materials from, and how much they have been paid."
      breadcrumbs={[{ label: "Overview", href: "/" }, { label: "Suppliers" }]}
      action={{ href: "/suppliers/new", label: "Add supplier" }} />
    {params.success && <Notice kind="success">{successMessages[String(params.success)] ?? "Saved."}</Notice>}
    {params.error && <Notice kind="error">Something went wrong. Please try again.</Notice>}

    <section className="card overflow-hidden" aria-labelledby="suppliers-title">
      <h2 id="suppliers-title" className="sr-only">Supplier register</h2>
      <TableToolbar>
        <SearchInput params={params} label="Search suppliers" placeholder="Search supplier name…" />
        <UrlSelect params={params} name="status" label="Filter by status" options={[{ value: "", label: "All statuses" }, { value: "active", label: "Active" }, { value: "archived", label: "Archived" }]} />
        {filtered && <Link href="/suppliers" className="btn btn-ghost btn-sm">Clear filters</Link>}
      </TableToolbar>
      {suppliers.length ? <>
        <div className="table-wrap"><table className="data-table min-w-[720px]">
          <thead><tr>
            <SortHeader label="Supplier" column="name" sort={list.sort} dir={list.dir} pathname="/suppliers" params={params} />
            <th scope="col">Contact</th>
            <th scope="col">Status</th>
            <th scope="col" className="text-right">Deliveries</th>
            <th scope="col" className="text-right">Payment received</th>
            <th scope="col"><span className="sr-only">Actions</span></th>
          </tr></thead>
          <tbody>{suppliers.map(s => {
            const purchases = sumMoney(s.materials.map(m => materialTotal(m.quantity, m.unitCost)));
            const received = sumMoney(s.materials.flatMap(m => m.payments.map(p => p.amount)));
            const receivedBadge = !s.materials.length ? null
              : received.gte(purchases) ? <Badge tone="success">Fully paid</Badge>
              : received.gt(0) ? <Badge tone="warning">Partly paid</Badge>
              : <Badge tone="danger">Not paid</Badge>;
            return <tr key={s.id}>
              <td className="font-semibold text-ink">{s.name}{s.notes && <span className="block max-w-[260px] truncate text-xs font-normal text-muted" title={s.notes}>{s.notes}</span>}</td>
              <td>{s.contact || s.phone ? <><span className="block">{s.contact ?? "—"}</span>{s.phone && <a href={`tel:${s.phone}`} className="text-xs text-brand-ink hover:underline">{s.phone}</a>}</> : <span className="text-subtle">—</span>}</td>
              <td>{s.archivedAt ? <Badge tone="neutral">Archived</Badge> : <Badge tone="success">Active</Badge>}</td>
              <td className="num">{s.materials.length}</td>
              <td className="num"><span className="block font-semibold text-ink">{fmt(received)}</span>{receivedBadge && <span className="mt-1 inline-block">{receivedBadge}</span>}</td>
              <td className="w-12 py-2"><RowActions kind="supplier" name={s.name} editHref={`/suppliers/${s.id}/edit`}
                onDelete={deleteSupplierAction.bind(null, s.id)}
                warning={s.materials.length ? `Its ${s.materials.length} deliver${s.materials.length === 1 ? "y" : "ies"} will be kept and shown as "No supplier".` : undefined}
                onToggleArchive={s.archivedAt ? { label: "Restore", run: setSupplierArchivedAction.bind(null, s.id, false) } : { label: "Archive", run: setSupplierArchivedAction.bind(null, s.id, true) }} /></td>
            </tr>;
          })}</tbody>
        </table></div>
        <Pagination pathname="/suppliers" params={params} page={win.page} pageCount={win.pageCount} from={win.from} to={win.to} total={total} noun="suppliers" />
      </> : filtered
        ? <EmptyState variant="no-results" title="No suppliers match your filters" action={<Link href="/suppliers" className="btn btn-secondary btn-sm">Clear filters</Link>} />
        : <EmptyState icon={Truck} title="No suppliers yet" description="Add suppliers to track deliveries and payments. You can also record materials without a supplier." action={<Link href="/suppliers/new" className="btn btn-primary btn-sm"><Plus size={16} aria-hidden="true" />Add supplier</Link>} />}
    </section>
  </>;
}
