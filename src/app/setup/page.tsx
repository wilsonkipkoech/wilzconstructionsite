import { redirect } from "next/navigation";
import { getServerSession } from "next-auth";
import { Hammer } from "lucide-react";
import { authOptions } from "@/lib/auth";
import { prisma } from "@/lib/prisma";
import { SetupProjectForm } from "@/components/project-forms";

export const dynamic = "force-dynamic";
export default async function SetupPage() {
  const session = await getServerSession(authOptions);
  if (!session) redirect("/login");
  if (await prisma.project.findFirst({ where: { ownerId: session.user.id } })) redirect("/");
  return <main className="grid min-h-screen place-items-center px-5 py-16">
    <div className="card w-full max-w-lg p-6 sm:p-8">
      <span className="grid h-11 w-11 place-items-center rounded-xl bg-brand text-white"><Hammer size={20} aria-hidden="true" /></span>
      <h1 className="mt-5 text-2xl font-bold text-ink">Create your project</h1>
      <p className="mt-1 text-sm text-muted">Start with the standard construction phase checklist. You can rename or add phases later.</p>
      <SetupProjectForm />
    </div>
  </main>;
}
