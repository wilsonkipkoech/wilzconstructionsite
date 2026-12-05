import Link from "next/link";
import { redirect } from "next/navigation";
import { Download, Plus } from "lucide-react";
import type { ExpenseCategory, Prisma } from "@prisma/client";
import { PageHeading } from "@/components/page-heading";
import { Notice } from "@/components/notice";
import { RowActions } from "@/components/transaction-form";
import { categoryLabel, expenseCategories } from "@/lib/categories";
import { Badge, PaymentStatusBadge } from "@/components/ui/badge";
import { Pagination, SortHeader, TableToolbar } from "@/components/ui/data-table";
import { EmptyState } from "@/components/ui/empty-state";
import { SearchInput, UrlSelect } from "@/components/ui/url-controls";
import { deleteExpenseAction, markAsPaidAction } from "@/app/actions";
import { getOwnedProject } from "@/lib/project";
import { formatMoney, paymentStatus, sumMoney } from "@/lib/money";
import { PAGE_SIZES, pageWindow, parseListParams, readParam, type RawSearchParams } from "@/lib/list-params";
import { prisma } from "@/lib/prisma";

const successMessages: Record<string, string> = {
  added: "Expense added successfully.",
  updated: "Expense updated successfully.",
};
const SORTS = ["date", "description", "category", "amount"] as const;
const orderBy: Record<(typeof SORTS)[number], (dir: "asc" | "desc") => Prisma.ExpenseOrderByWithRelationInput[]> = {
  date: dir => [{ date: dir }, { createdAt: dir }],
  description: dir => [{ description: dir }, { date: "desc" }],
  category: dir => [{ category: dir }, { date: "desc" }],
  amount: dir => [{ amount: dir }, { date: "desc" }],
};
const categoryValues = expenseCategories.map(([v]) => v) as readonly string[];

export const dynamic = "force-dynamic";
export default async function ExpensesPage({ searchParams }: { searchParams: Promise<RawSearchParams> }) {
  const project = await getOwnedProject();
  if (!project) redirect("/setup");
  const params = await searchParams;
  const list = parseListParams(params, { sorts: SORTS, defaultSort: "date" });
  const phaseFilter = readParam(params, "phase");
  const categoryRaw = readParam(params, "category");
  const categoryFilter = categoryValues.includes(categoryRaw) ? (categoryRaw as ExpenseCategory) : "";
  const where: Prisma.ExpenseWhereInput = {
    projectId: project.id,
    ...(list.q ? { description: { contains: list.q } } : {}),
    ...(phaseFilter === "none" ? { phaseId: null } : phaseFilter ? { phaseId: phaseFilter } : {}),
    ...(categoryFilter ? { category: categoryFilter } : {}),
  };
  const [total, sum, phases] = await Promise.all([
    prisma.expense.count({ where }),
    prisma.expense.aggregate({ where, _sum: { amount: true } }),
    prisma.constructionPhase.findMany({ where: { projectId: project.id }, orderBy: { order: "asc" }, select: { id: true, name: true, archivedAt: true } }),
  ]);
  const win = pageWindow(list.page, list.pageSize, total);
  const expenses = await prisma.expense.findMany({
    where,
    include: { phase: { select: { name: true } }, payments: { select: { amount: true } } },
    orderBy: orderBy[list.sort](list.dir),
    skip: win.skip,
    take: win.take,
  });
  const filtered = Boolean(list.q || phaseFilter || categoryFilter);
  const sortProps = { sort: list.sort, dir: list.dir, pathname: "/expenses", params };

  return <>
    <PageHeading title="Expenses" description="Labour, transport, and other project costs."
      breadcrumbs={[{ label: "Overview", href: "/" }, { label: "Expenses" }]}
      action={{ href: "/expenses/new", label: "Add expense" }} />
    {params.success && <Notice kind="success">{successMessages[String(params.success)] ?? "Saved."}</Notice>}
    {params.error && <Notice kind="error">Something went wrong. Please try again.</Notice>}
    <section className="card overflow-hidden" aria-labelledby="expenses-title">
      <h2 id="expenses-title" className="sr-only">Expense register</h2>
      <TableToolbar actions={<>
        <p className="text-sm text-muted">{filtered ? "Filtered total" : "Total"}: <strong className="text-ink tabular-nums">{formatMoney(sum._sum.amount ?? 0, project.currency)}</strong></p>
        <Link prefetch={false} href="/api/exports/expenses" className="btn btn-secondary btn-sm"><Download size={15} aria-hidden="true" />Export CSV</Link>
      </>}>
        <SearchInput params={params} label="Search expenses" placeholder="Search description…" />
        <UrlSelect params={params} name="category" label="Filter by category" options={[{ value: "", label: "All categories" }, ...expenseCategories.map(([value, label]) => ({ value, label }))]} />
        <UrlSelect params={params} name="phase" label="Filter by phase" options={[{ value: "", label: "All phases" }, { value: "none", label: "Unassigned" }, ...phases.map(p => ({ value: p.id, label: p.archivedAt ? `${p.name} (archived)` : p.name }))]} />
        {filtered && <Link href="/expenses" className="btn btn-ghost btn-sm">Clear filters</Link>}
      </TableToolbar>
      {expenses.length ? <>
        <div className="table-wrap">
          <table className="data-table min-w-[880px]">
            <thead><tr>
              <SortHeader label="Description" column="description" {...sortProps} />
              <th scope="col">Phase</th>
              <SortHeader label="Category" column="category" {...sortProps} />
              <th scope="col">Payee</th>
              <SortHeader label="Cost" column="amount" align="right" {...sortProps} />
              <th scope="col">Payment</th>
              <th scope="col" className="hidden xl:table-cell">Notes</th>
              <SortHeader label="Date" column="date" {...sortProps} />
              <th scope="col"><span className="sr-only">Actions</span></th>
            </tr></thead>
            <tbody>{expenses.map(e => {
              const paid = sumMoney(e.payments.map(p => p.amount));
              const label = e.customCategory || categoryLabel(e.category);
              return <tr key={e.id}>
                <td className="font-semibold text-ink">{e.description}</td>
                <td>{e.phase?.name ?? <span className="text-subtle">Unassigned</span>}</td>
                <td><Badge tone="neutral" dot={false}>{label}</Badge></td>
                <td>{e.payee ?? <span className="text-subtle">—</span>}</td>
                <td className="num font-semibold text-ink">{formatMoney(e.amount, project.currency)}</td>
                <td><PaymentStatusBadge status={paymentStatus(e.amount, paid)} /></td>
                <td className="hidden max-w-[220px] text-muted xl:table-cell"><span className="line-clamp-2" title={e.notes ?? undefined}>{e.notes ?? <span className="text-subtle">—</span>}</span></td>
                <td className="whitespace-nowrap">{e.date.toISOString().slice(0, 10)}</td>
                <td className="w-12 py-2"><RowActions kind="expense" editHref={`/expenses/${e.id}/edit`} name={e.description} warning={e.payments.length ? `${e.payments.length} linked payment record(s) will also be deleted.` : undefined} onDelete={deleteExpenseAction.bind(null, e.id)}
                  {...(e.amount.gt(paid) ? { onMarkPaid: markAsPaidAction.bind(null, "expense", e.id), due: formatMoney(e.amount.sub(paid), project.currency) } : {})} /></td>
              </tr>;
            })}</tbody>
          </table>
        </div>
        <div className="flex flex-col items-stretch sm:flex-row sm:items-center">
          <div className="flex-1"><Pagination pathname="/expenses" params={params} page={win.page} pageCount={win.pageCount} from={win.from} to={win.to} total={total} noun="expenses" /></div>
          <div className="flex justify-center border-t border-line px-4 py-3 sm:border-l"><UrlSelect params={params} name="size" label="Rows per page" hideLabel={false} options={PAGE_SIZES.map(s => ({ value: s === 10 ? "" : String(s), label: String(s) }))} /></div>
        </div>
      </> : filtered
        ? <EmptyState variant="no-results" title="No expenses match your filters" description="Try a different search term or clear the filters." action={<Link href="/expenses" className="btn btn-secondary btn-sm">Clear filters</Link>} />
        : <EmptyState title="No expenses yet" description="Record labour, transport, permits and other costs." action={<Link href="/expenses/new" className="btn btn-primary btn-sm"><Plus size={16} aria-hidden="true" />Add expense</Link>} />}
    </section>
  </>;
}
