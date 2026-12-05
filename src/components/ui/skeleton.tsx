import { cn } from "@/lib/utils";

export function Skeleton({ className }: { className?: string }) {
  return <div aria-hidden="true" className={cn("skeleton", className)} />;
}

export function PageHeaderSkeleton() {
  return <div className="mb-6 space-y-3"><Skeleton className="h-4 w-40" /><Skeleton className="h-8 w-64" /><Skeleton className="h-4 w-80 max-w-full" /></div>;
}

export function StatGridSkeleton({ count = 4 }: { count?: number }) {
  return <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-4">{Array.from({ length: count }, (_, i) => <div key={i} className="card p-5"><Skeleton className="h-11 w-11 rounded-xl" /><Skeleton className="mt-4 h-4 w-24" /><Skeleton className="mt-2 h-7 w-36" /></div>)}</div>;
}

export function TableSkeleton({ rows = 6, columns = 6 }: { rows?: number; columns?: number }) {
  return <div className="card overflow-hidden">
    <div className="flex flex-wrap gap-3 border-b border-line p-4"><Skeleton className="h-10 w-64 max-w-full" /><Skeleton className="h-10 w-36" /><Skeleton className="ml-auto h-10 w-28" /></div>
    <div className="divide-y divide-line">{Array.from({ length: rows }, (_, r) => <div key={r} className="flex gap-4 px-4 py-4">{Array.from({ length: columns }, (_, c) => <Skeleton key={c} className={cn("h-4", c === 0 ? "w-40" : "flex-1")} />)}</div>)}</div>
  </div>;
}

export function FormSkeleton() {
  return <div className="grid gap-6 lg:grid-cols-[minmax(0,1fr)_320px]">
    <div className="space-y-6">{[0, 1].map(i => <div key={i} className="card p-5"><Skeleton className="h-5 w-40" /><div className="mt-5 grid gap-4 sm:grid-cols-2">{Array.from({ length: 4 }, (_, j) => <div key={j}><Skeleton className="h-4 w-24" /><Skeleton className="mt-2 h-11 w-full" /></div>)}</div></div>)}</div>
    <div className="card h-48 p-5"><Skeleton className="h-5 w-32" /><Skeleton className="mt-4 h-10 w-full" /></div>
  </div>;
}
