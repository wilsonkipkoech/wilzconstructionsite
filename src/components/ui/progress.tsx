import { cn } from "@/lib/utils";

/** Accessible progress bar. `tone` defaults to warning/danger thresholds when `auto` is set. */
export function ProgressBar({ value, label, tone = "brand", className, size = "md" }: {
  value: number;
  label: string;
  tone?: "brand" | "success" | "warning" | "danger" | "auto";
  className?: string;
  size?: "sm" | "md";
}) {
  const clamped = Math.max(0, Math.min(100, value));
  const resolved = tone === "auto" ? (value >= 100 ? "danger" : value >= 80 ? "warning" : "brand") : tone;
  const fill = { brand: "bg-brand", success: "bg-success", warning: "bg-warning", danger: "bg-danger" }[resolved];
  return <div role="progressbar" aria-label={label} aria-valuemin={0} aria-valuemax={100} aria-valuenow={Math.round(clamped)}
    className={cn("w-full overflow-hidden rounded-full bg-surface-sunken", size === "sm" ? "h-1.5" : "h-2.5", className)}>
    <div className={cn("h-full rounded-full transition-[width] duration-500", fill)} style={{ width: `${clamped}%` }} />
  </div>;
}
