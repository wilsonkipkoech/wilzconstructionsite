import { redirect } from "next/navigation";
import { AppShell } from "@/components/app-shell";
import { PageHeading } from "@/components/page-heading";
import { Notice } from "@/components/notice";
import { archiveSupplierAction, createSupplierAction } from "@/app/actions";
import { getOwnedProject } from "@/lib/project";
import { formatMoney, materialTotal, sumMoney } from "@/lib/money";
import { prisma } from "@/lib/prisma";

export const dynamic = "force-dynamic";
export default async function SuppliersPage({ searchParams }: { searchParams: Promise<{ error?: string; success?: string }> }) {
  const project = await getOwnedProject();
  if (!project) redirect("/setup");
  const params = await searchParams;
  const suppliers = await prisma.supplier.findMany({
    where: { projectId: project.id },
    include: { materials: { include: { payments: true } } },
    orderBy: { name: "asc" },
  });
  return <AppShell active="/suppliers"><PageHeading title="Suppliers" description="Supplier totals are derived from material deliveries and their payments." />
    {params.success && <Notice kind="success">{params.success === "archived" ? "Supplier archived. Historical deliveries remain unchanged." : "Supplier added."}</Notice>}
    {params.error && <Notice kind="error">Supplier name is required.</Notice>}
    <section className="card mb-5 p-4 sm:p-5"><h2 className="mb-4 font-bold">Add supplier</h2><form action={createSupplierAction} className="grid gap-3 sm:grid-cols-2">
      <label className="text-sm font-semibold">Business name<input className="form-control mt-1.5" name="name" required maxLength={160} /></label>
      <label className="text-sm font-semibold">Contact person<input className="form-control mt-1.5" name="contact" maxLength={120} /></label>
      <label className="text-sm font-semibold">Phone number<input className="form-control mt-1.5" name="phone" maxLength={40} /></label>
      <label className="text-sm font-semibold">Notes<input className="form-control mt-1.5" name="notes" maxLength={1000} /></label>
      <button className="btn-primary sm:col-span-2">Save supplier</button>
    </form></section>
    <section className="card p-4 sm:p-5"><h2 className="mb-4 font-bold">Supplier register</h2>
      {suppliers.length ? <div className="table-wrap"><table className="w-full text-left text-sm"><thead className="text-xs uppercase text-gray-500"><tr><th className="pb-3 pr-4">Supplier</th><th className="pb-3 pr-4">Materials</th><th className="pb-3 pr-4 text-right">Purchases</th><th className="pb-3 pr-4 text-right">Paid</th><th className="pb-3 text-right">Outstanding</th></tr></thead><tbody>{suppliers.map(s => {
        const total = sumMoney(s.materials.map(m => materialTotal(m.quantity, m.unitCost)));
        const paid = sumMoney(s.materials.flatMap(m => m.payments.map(p => p.amount)));
        return <tr key={s.id} className={`border-t ${s.archivedAt ? "opacity-60" : ""}`}><td className="py-3 pr-4 font-semibold">{s.name}<span className="block text-xs font-normal text-gray-500">{s.phone || s.contact || (s.archivedAt ? "Archived" : "")}</span>{!s.archivedAt && <form action={archiveSupplierAction} className="mt-1"><input type="hidden" name="supplierId" value={s.id} /><button className="text-xs font-normal text-red-700 underline">Archive</button></form>}</td><td className="py-3 pr-4">{s.materials.length}</td><td className="py-3 pr-4 text-right">{formatMoney(total, project.currency)}</td><td className="py-3 pr-4 text-right">{formatMoney(paid, project.currency)}</td><td className="py-3 text-right font-semibold">{formatMoney(total.sub(paid), project.currency)}</td></tr>;
      })}</tbody></table></div> : <p className="rounded-xl bg-gray-50 p-6 text-center text-sm text-gray-600">No suppliers added. You can also record a material without a supplier.</p>}
    </section>
  </AppShell>;
}
