import { notFound, redirect } from "next/navigation";
import { PageHeading } from "@/components/page-heading";
import { SupplierForm } from "@/components/transaction-form";
import { getOwnedProject } from "@/lib/project";
import { prisma } from "@/lib/prisma";

export const dynamic = "force-dynamic";
export default async function EditSupplierPage({ params }: { params: Promise<{ id: string }> }) {
  const project = await getOwnedProject();
  if (!project) redirect("/setup");
  const { id } = await params;
  const supplier = await prisma.supplier.findFirst({ where: { id, projectId: project.id } });
  if (!supplier) notFound();
  return <>
    <PageHeading title="Edit supplier" description={<>Update the details for <strong className="text-ink">{supplier.name}</strong>.</>} breadcrumbs={[{ label: "Overview", href: "/" }, { label: "Suppliers", href: "/suppliers" }, { label: "Edit" }]} />
    <SupplierForm initial={{ id: supplier.id, name: supplier.name, contact: supplier.contact, phone: supplier.phone, notes: supplier.notes }} />
  </>;
}
