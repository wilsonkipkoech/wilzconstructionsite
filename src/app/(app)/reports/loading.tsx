import { PageHeaderSkeleton, StatGridSkeleton, TableSkeleton } from "@/components/ui/skeleton";

export default function Loading() {
  return <div aria-busy="true" aria-label="Loading reports"><PageHeaderSkeleton /><StatGridSkeleton /><div className="mt-6"><TableSkeleton columns={6} /></div></div>;
}
