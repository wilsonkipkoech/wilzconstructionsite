import { PageHeaderSkeleton, TableSkeleton } from "@/components/ui/skeleton";

export default function Loading() {
  return <div aria-busy="true" aria-label="Loading materials"><PageHeaderSkeleton /><TableSkeleton columns={7} /></div>;
}
