import { cn } from "@/lib/utils";

export type BadgeTone = "neutral" | "brand" | "success" | "warning" | "danger" | "info";

const tones: Record<BadgeTone, string> = {
  neutral: "bg-neutral-soft text-muted",
  brand: "bg-brand-soft text-brand-ink",
  success: "bg-success-soft text-success",
  warning: "bg-warning-soft text-warning",
  danger: "bg-danger-soft text-danger",
  info: "bg-info-soft text-info",
};

/** Text badge. The text always carries the meaning; color only reinforces it. */
export function Badge({ tone = "neutral", children, className, dot = true }: { tone?: BadgeTone; children: React.ReactNode; className?: string; dot?: boolean }) {
  return <span className={cn("inline-flex items-center gap-1.5 whitespace-nowrap rounded-full px-2.5 py-0.5 text-xs font-semibold", tones[tone], className)}>
    {dot && <span aria-hidden="true" className="h-1.5 w-1.5 rounded-full bg-current" />}
    {children}
  </span>;
}

const phaseStatus: Record<string, { label: string; tone: BadgeTone }> = {
  NOT_STARTED: { label: "Not started", tone: "neutral" },
  IN_PROGRESS: { label: "In progress", tone: "info" },
  COMPLETED: { label: "Completed", tone: "success" },
  ON_HOLD: { label: "On hold", tone: "warning" },
};

export function PhaseStatusBadge({ status }: { status: string }) {
  const s = phaseStatus[status] ?? { label: status.replaceAll("_", " ").toLowerCase(), tone: "neutral" as const };
  return <Badge tone={s.tone}>{s.label}</Badge>;
}

const paymentStatus: Record<string, { label: string; tone: BadgeTone }> = {
  PAID: { label: "Paid", tone: "success" },
  PARTIALLY_PAID: { label: "Partly paid", tone: "warning" },
  UNPAID: { label: "Unpaid", tone: "danger" },
};

export function PaymentStatusBadge({ status }: { status: string }) {
  const s = paymentStatus[status] ?? { label: status, tone: "neutral" as const };
  return <Badge tone={s.tone}>{s.label}</Badge>;
}
