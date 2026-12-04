import Link from "next/link";
import { Plus } from "lucide-react";

export function PageHeading({ title, description, action }: { title: string; description: string; action?: { href: string; label: string } }) {
  return <div className="mb-6 flex flex-wrap items-start justify-between gap-4">
    <div><h1 className="text-2xl font-bold tracking-tight sm:text-3xl">{title}</h1><p className="mt-1 text-sm text-[#64727a]">{description}</p></div>
    {action && <Link className="btn-primary focus-ring inline-flex items-center gap-2" href={action.href}><Plus size={18} />{action.label}</Link>}
  </div>;
}
