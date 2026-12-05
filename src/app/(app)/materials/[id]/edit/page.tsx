import { notFound, redirect } from "next/navigation";
import { PageHeading } from "@/components/page-heading";
import { MaterialForm } from "@/components/transaction-form";
import { getOwnedProject } from "@/lib/project";
import { prisma } from "@/lib/prisma";
import { materialTotal, paymentStatus, sumMoney } from "@/lib/money";

export const dynamic = "force-dynamic";
export default async function EditMaterialPage({ params }: { params: Promise<{ id: string }> }) {
  const project = await getOwnedProject();
  if (!project) redirect("/setup");
  const { id } = await params;
  // Scoped to the owner's project: other users' records are indistinguishable from missing ones.
  const material = await prisma.materialDelivery.findFirst({ where: { id, projectId: project.id }, include: { phase: true, supplier: true, payments: { select: { amount: true } } } });
  if (!material) notFound();
  // Keep the record's current phase/supplier selectable even if since archived.
  const phases = project.phases.map(({ id, name, status }) => ({ id, name, status }));
  if (!phases.some(p => p.id === material.phaseId)) phases.unshift({ id: material.phase.id, name: `${material.phase.name} (archived)`, status: material.phase.status });
  const suppliers = project.suppliers.map(({ id, name }) => ({ id, name }));
  if (material.supplier && !suppliers.some(s => s.id === material.supplier!.id)) suppliers.unshift({ id: material.supplier.id, name: `${material.supplier.name} (archived)` });
  const paid = sumMoney(material.payments.map(p => p.amount));
  const status = paymentStatus(materialTotal(material.quantity, material.unitCost), paid) as "PAID" | "PARTIALLY_PAID" | "UNPAID";
  return <>
    <PageHeading title="Edit material" description={<>Update the details for <strong className="text-ink">{material.material}</strong>.</>}
      breadcrumbs={[{ label: "Overview", href: "/" }, { label: "Materials", href: "/materials" }, { label: "Edit" }]} />
    <MaterialForm phases={phases} suppliers={suppliers} threshold={project.highValueThreshold.toString()} currency={project.currency} initial={{
      id: material.id, version: material.version, material: material.material, phaseId: material.phaseId, supplierId: material.supplierId,
      quantity: material.quantity.toString(), unit: material.unit, unitCost: material.unitCost.toFixed(2), notes: material.notes, date: material.date.toISOString().slice(0, 10),
      paymentStatus: status, paid: paid.toFixed(2),
    }} />
  </>;
}
