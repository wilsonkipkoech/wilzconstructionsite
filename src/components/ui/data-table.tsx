import Link from "next/link";
import { ArrowDown, ArrowUp, ArrowUpDown, ChevronLeft, ChevronRight } from "lucide-react";
import { cn } from "@/lib/utils";
import { listHref, pageNumbers, type RawSearchParams, type SortDir } from "@/lib/list-params";

/** Toolbar row above a table: search/filters on the left, actions on the right. Wraps on small screens. */
export function TableToolbar({ children, actions }: { children: React.ReactNode; actions?: React.ReactNode }) {
  return <div className="flex flex-col gap-3 border-b border-line p-4 lg:flex-row lg:items-center lg:justify-between">
    <div className="flex min-w-0 flex-1 flex-wrap items-center gap-2">{children}</div>
    {actions && <div className="flex flex-wrap items-center gap-2">{actions}</div>}
  </div>;
}

/** Sortable column header; the link toggles direction and is announced via aria-sort. */
export function SortHeader({ label, column, sort, dir, pathname, params, className, align = "left" }: {
  label: string; column: string; sort: string; dir: SortDir; pathname: string; params: RawSearchParams; className?: string; align?: "left" | "right";
}) {
  const active = sort === column;
  const nextDir: SortDir = active && dir === "desc" ? "asc" : active ? "desc" : column === "date" ? "desc" : "asc";
  const Icon = !active ? ArrowUpDown : dir === "asc" ? ArrowUp : ArrowDown;
  return <th scope="col" aria-sort={active ? (dir === "asc" ? "ascending" : "descending") : "none"} className={cn(align === "right" && "text-right", className)}>
    <Link href={listHref(pathname, params, { sort: column, dir: nextDir, page: null })} scroll={false}
      className={cn("focus-ring inline-flex items-center gap-1 rounded hover:text-ink", active && "text-ink", align === "right" && "flex-row-reverse")}>
      {label}<Icon size={13} aria-hidden="true" className={active ? "" : "opacity-50"} />
      <span className="sr-only">{active ? `, sorted ${dir === "asc" ? "ascending" : "descending"}. Activate to sort ${nextDir === "asc" ? "ascending" : "descending"}` : ", activate to sort"}</span>
    </Link>
  </th>;
}

export function Pagination({ pathname, params, page, pageCount, from, to, total, noun }: {
  pathname: string; params: RawSearchParams; page: number; pageCount: number; from: number; to: number; total: number; noun: string;
}) {
  const link = (p: number) => listHref(pathname, params, { page: p });
  const base = "focus-ring grid h-9 min-w-9 place-items-center rounded-lg px-2 text-sm";
  return <nav aria-label={`${noun} pagination`} className="flex flex-col items-center justify-between gap-3 border-t border-line px-4 py-3 sm:flex-row">
    <p className="text-sm text-muted" aria-live="polite">Showing <strong className="text-ink">{from}–{to}</strong> of <strong className="text-ink">{total}</strong> {noun}</p>
    {pageCount > 1 && <ul className="flex items-center gap-1">
      <li>{page > 1 ? <Link href={link(page - 1)} scroll={false} className={cn(base, "border border-line hover:bg-surface-muted")} aria-label="Previous page"><ChevronLeft size={16} /></Link> : <span className={cn(base, "border border-line opacity-40")} aria-hidden="true"><ChevronLeft size={16} /></span>}</li>
      {pageNumbers(page, pageCount).map((p, i) => <li key={p ?? `gap-${i}`} className={cn(p !== page && p !== 1 && p !== pageCount && "hidden sm:block")}>
        {p === null ? <span className="px-1 text-subtle" aria-hidden="true">…</span>
          : p === page ? <span aria-current="page" className={cn(base, "bg-brand font-semibold text-on-brand")}>{p}</span>
          : <Link href={link(p)} scroll={false} className={cn(base, "hover:bg-surface-muted")} aria-label={`Page ${p}`}>{p}</Link>}
      </li>)}
      <li>{page < pageCount ? <Link href={link(page + 1)} scroll={false} className={cn(base, "border border-line hover:bg-surface-muted")} aria-label="Next page"><ChevronRight size={16} /></Link> : <span className={cn(base, "border border-line opacity-40")} aria-hidden="true"><ChevronRight size={16} /></span>}</li>
    </ul>}
  </nav>;
}
