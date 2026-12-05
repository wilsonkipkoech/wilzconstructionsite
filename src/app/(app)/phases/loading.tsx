import { PageHeaderSkeleton, Skeleton } from "@/components/ui/skeleton";

export default function Loading() {
  return <div aria-busy="true" aria-label="Loading phases"><PageHeaderSkeleton />
    <div className="grid gap-4 md:grid-cols-2 xl:grid-cols-3">{Array.from({ length: 6 }, (_, i) => <div key={i} className="card p-5"><Skeleton className="h-4 w-20" /><Skeleton className="mt-2 h-5 w-40" /><Skeleton className="mt-5 h-2.5 w-full" /><Skeleton className="mt-4 h-14 w-full" /></div>)}</div>
  </div>;
}
