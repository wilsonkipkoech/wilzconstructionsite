import { redirect } from "next/navigation";
import { PageHeading } from "@/components/page-heading";
import { MaterialForm } from "@/components/transaction-form";
import { getOwnedProject } from "@/lib/project";

export const dynamic = "force-dynamic";
export default async function NewMaterialPage() {
  const project = await getOwnedProject();
  if (!project) redirect("/setup");
  return <>
    <PageHeading title="Add material" description="Total cost is calculated automatically from quantity × unit cost."
      breadcrumbs={[{ label: "Overview", href: "/" }, { label: "Materials", href: "/materials" }, { label: "Add material" }]} />
    <MaterialForm phases={project.phases.map(({ id, name, status }) => ({ id, name, status }))} suppliers={project.suppliers.map(({ id, name }) => ({ id, name }))} threshold={project.highValueThreshold.toString()} currency={project.currency} />
  </>;
}
