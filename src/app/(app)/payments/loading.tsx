import { PageHeaderSkeleton, StatGridSkeleton, TableSkeleton } from "@/components/ui/skeleton";

export default function Loading() {
  return <div aria-busy="true" aria-label="Loading payments"><PageHeaderSkeleton /><StatGridSkeleton count={3} /><div className="mt-6"><TableSkeleton columns={5} /></div></div>;
}
