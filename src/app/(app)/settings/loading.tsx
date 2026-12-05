import { FormSkeleton, PageHeaderSkeleton } from "@/components/ui/skeleton";

export default function Loading() {
  return <div aria-busy="true" aria-label="Loading settings"><PageHeaderSkeleton /><FormSkeleton /></div>;
}
