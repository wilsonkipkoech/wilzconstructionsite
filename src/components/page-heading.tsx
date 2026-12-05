import Link from "next/link";
import { ChevronRight, Plus } from "lucide-react";

export type Crumb = { label: string; href?: string };

/** Page header: breadcrumbs, title, description, and right-aligned actions that wrap on small screens. */
export function PageHeading({ title, description, breadcrumbs, action, actions }: {
  title: string;
  description?: React.ReactNode;
  breadcrumbs?: Crumb[];
  action?: { href: string; label: string };
  actions?: React.ReactNode;
}) {
  return <div className="mb-6 flex flex-col gap-4 sm:flex-row sm:items-end sm:justify-between">
    <div className="min-w-0">
      {breadcrumbs && <nav aria-label="Breadcrumb" className="mb-2">
        <ol className="flex flex-wrap items-center gap-1 text-sm text-muted">
          {breadcrumbs.map((crumb, i) => <li key={crumb.label} className="flex items-center gap-1">
            {i > 0 && <ChevronRight size={14} aria-hidden="true" className="text-subtle" />}
            {crumb.href ? <Link href={crumb.href} className="focus-ring rounded hover:text-ink">{crumb.label}</Link> : <span aria-current="page" className="text-ink">{crumb.label}</span>}
          </li>)}
        </ol>
      </nav>}
      <h1 className="text-2xl font-bold tracking-tight text-ink sm:text-[28px]">{title}</h1>
      {description && <p className="mt-1 text-sm text-muted">{description}</p>}
    </div>
    {(action || actions) && <div className="flex flex-wrap items-center gap-2">
      {actions}
      {action && <Link className="btn btn-primary" href={action.href}><Plus size={18} aria-hidden="true" />{action.label}</Link>}
    </div>}
  </div>;
}
