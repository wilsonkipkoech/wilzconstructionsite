import { PageHeaderSkeleton, TableSkeleton } from "@/components/ui/skeleton";

export default function Loading() {
  return <div aria-busy="true" aria-label="Loading suppliers"><PageHeaderSkeleton /><TableSkeleton columns={6} /></div>;
}
