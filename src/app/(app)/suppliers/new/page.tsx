import { PageHeading } from "@/components/page-heading";
import { SupplierForm } from "@/components/transaction-form";

export default function NewSupplierPage() {
  return <>
    <PageHeading title="Add supplier" description="Contact details are optional." breadcrumbs={[{ label: "Overview", href: "/" }, { label: "Suppliers", href: "/suppliers" }, { label: "Add supplier" }]} />
    <SupplierForm />
  </>;
}
