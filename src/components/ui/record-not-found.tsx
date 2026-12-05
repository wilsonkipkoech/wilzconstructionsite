import Link from "next/link";
import { FileQuestion } from "lucide-react";
import { EmptyState } from "@/components/ui/empty-state";

/** Shown when a record is missing, deleted, or belongs to another account (indistinguishable by design). */
export function RecordNotFound({ noun, href }: { noun: string; href: string }) {
  return <div className="card mx-auto mt-6 max-w-lg">
    <EmptyState icon={FileQuestion} title={`This ${noun} can't be found`} description={`It may have been deleted, or the link is incorrect.`}
      action={<Link href={href} className="btn btn-primary btn-sm">Return to list</Link>} />
  </div>;
}
