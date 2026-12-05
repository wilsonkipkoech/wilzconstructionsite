import { cn } from "@/lib/utils";

export type StatTone = "brand" | "info" | "success" | "warning" | "danger" | "neutral";
const iconTones: Record<StatTone, string> = {
  brand: "bg-brand-soft text-brand-ink",
  info: "bg-info-soft text-info",
  success: "bg-success-soft text-success",
  warning: "bg-warning-soft text-warning",
  danger: "bg-danger-soft text-danger",
  neutral: "bg-neutral-soft text-muted",
};

export function StatCard({ label, value, caption, icon: Icon, tone = "neutral", footer }: {
  label: string;
  value: string;
  caption?: React.ReactNode;
  icon: React.ElementType;
  tone?: StatTone;
  footer?: React.ReactNode;
}) {
  return <article className="card flex flex-col p-5">
    <div className="flex items-start justify-between gap-3">
      <span className={cn("grid h-11 w-11 shrink-0 place-items-center rounded-xl", iconTones[tone])}><Icon size={20} aria-hidden="true" /></span>
    </div>
    <p className="mt-4 text-sm text-muted">{label}</p>
    <p className="mt-1 break-words text-2xl font-bold tracking-tight text-ink tabular-nums">{value}</p>
    {caption && <p className="mt-1 text-xs text-muted">{caption}</p>}
    {footer && <div className="mt-4 border-t border-line pt-3">{footer}</div>}
  </article>;
}
