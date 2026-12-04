import { getServerSession } from "next-auth";
import { authOptions } from "@/lib/auth";
import { prisma } from "@/lib/prisma";

export async function getOwnedProject() {
  const session = await getServerSession(authOptions);
  if (!session?.user?.id) return null;
  return prisma.project.findFirst({
    where: { ownerId: session.user.id },
    orderBy: { createdAt: "asc" },
    include: {
      phases: { where: { archivedAt: null }, orderBy: { order: "asc" } },
      suppliers: { where: { archivedAt: null }, orderBy: { name: "asc" } },
    },
  });
}

export async function requireUserId() {
  const session = await getServerSession(authOptions);
  if (!session?.user?.id) throw new Error("Please sign in to continue.");
  return session.user.id;
}
