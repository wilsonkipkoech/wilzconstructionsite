import { redirect } from "next/navigation";
import { getServerSession } from "next-auth";
import { authOptions } from "@/lib/auth";
import { createProjectAction } from "@/app/actions";
import { prisma } from "@/lib/prisma";

export const dynamic = "force-dynamic";
export default async function SetupPage() {
  const session = await getServerSession(authOptions);
  if (!session) redirect("/login");
  if (await prisma.project.findFirst({ where: { ownerId: session.user.id } })) redirect("/");
  return <main className="mx-auto max-w-lg px-5 py-16"><h1 className="text-2xl font-bold">Create your project</h1><p className="mt-2 text-sm text-gray-600">Start with the standard construction phase checklist.</p>
    <form action={createProjectAction} className="mt-6 card grid gap-4 p-5"><label className="text-sm font-semibold">Project name<input className="form-control mt-1.5" name="name" required maxLength={160} placeholder="Our family home" /></label><button className="btn-primary">Create project</button></form>
  </main>;
}
