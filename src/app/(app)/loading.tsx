import { PageHeaderSkeleton, Skeleton, StatGridSkeleton } from "@/components/ui/skeleton";

export default function Loading() {
  return <div aria-busy="true" aria-label="Loading">
    <PageHeaderSkeleton />
    <StatGridSkeleton />
    <div className="mt-6 grid gap-6 xl:grid-cols-[1.6fr_1fr]">
      <div className="card p-5"><Skeleton className="h-5 w-40" /><Skeleton className="mt-6 h-56 w-full" /></div>
      <div className="card p-5"><Skeleton className="h-5 w-32" /><Skeleton className="mx-auto mt-6 h-44 w-44 rounded-full" /></div>
    </div>
  </div>;
}
