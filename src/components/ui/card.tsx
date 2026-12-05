import { cn } from "@/lib/utils";

export function Card({ className, children, ...props }: React.HTMLAttributes<HTMLDivElement>) {
  return <div className={cn("card", className)} {...props}>{children}</div>;
}

/** Card with a titled header row (title, optional description and actions) and a body. */
export function SectionCard({ title, description, actions, children, className, bodyClassName, as: Tag = "section", id }: {
  title: React.ReactNode;
  description?: React.ReactNode;
  actions?: React.ReactNode;
  children: React.ReactNode;
  className?: string;
  bodyClassName?: string;
  as?: "section" | "article" | "div";
  id?: string;
}) {
  const headingId = id ? `${id}-title` : undefined;
  return <Tag className={cn("card", className)} aria-labelledby={headingId} id={id}>
    <header className="flex flex-wrap items-start justify-between gap-3 border-b border-line px-5 py-4">
      <div className="min-w-0">
        <h2 id={headingId} className="text-base font-semibold text-ink">{title}</h2>
        {description && <p className="mt-0.5 text-sm text-muted">{description}</p>}
      </div>
      {actions && <div className="flex flex-wrap items-center gap-2">{actions}</div>}
    </header>
    <div className={cn("p-5", bodyClassName)}>{children}</div>
  </Tag>;
}
