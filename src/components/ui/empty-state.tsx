import { Inbox, SearchX } from "lucide-react";
import { cn } from "@/lib/utils";

/** Distinguishes "nothing recorded yet" from "nothing matches the current filters". */
export function EmptyState({ title, description, action, variant = "empty", className, icon: Icon }: {
  title: string;
  description?: React.ReactNode;
  action?: React.ReactNode;
  variant?: "empty" | "no-results";
  className?: string;
  icon?: React.ElementType;
}) {
  const Glyph = Icon ?? (variant === "no-results" ? SearchX : Inbox);
  return <div className={cn("flex flex-col items-center justify-center px-6 py-12 text-center", className)}>
    <span className="mb-3 grid h-12 w-12 place-items-center rounded-full bg-surface-sunken text-subtle"><Glyph size={22} aria-hidden="true" /></span>
    <p className="font-semibold text-ink">{title}</p>
    {description && <p className="mt-1 max-w-sm text-sm text-muted">{description}</p>}
    {action && <div className="mt-4 flex flex-wrap justify-center gap-2">{action}</div>}
  </div>;
}
