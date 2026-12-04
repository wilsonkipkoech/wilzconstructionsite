"use server";

import { getServerSession } from "next-auth";
import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { Prisma } from "@prisma/client";
import bcrypt from "bcryptjs";
import { authOptions } from "@/lib/auth";
import { prisma } from "@/lib/prisma";
import { isHighValue, materialTotal } from "@/lib/money";
import {
  expenseSchema,
  materialSchema,
  paymentSchema,
  phaseProgressSchema,
  projectSettingsSchema,
  supplierSchema,
} from "@/lib/validation";

const defaultPhases = [
  "Planning / Approvals", "Site Preparation", "Excavation", "Foundation",
  "Ground Floor / Slab", "Walling", "Ring Beam / Structural Works", "Roofing",
  "Plumbing", "Electrical", "Doors & Windows", "Plastering", "Flooring / Tiling",
  "Ceiling", "Painting", "Kitchen & Bathroom Fittings", "External Works / Drainage",
  "Final Finishing",
];

async function ownedProject() {
  const session = await getServerSession(authOptions);
  if (!session?.user?.id) redirect("/login");
  const project = await prisma.project.findFirst({ where: { ownerId: session.user.id } });
  if (!project) redirect("/setup");
  return { project, userId: session.user.id };
}

function value(formData: FormData, key: string) {
  const result = formData.get(key);
  return typeof result === "string" ? result : "";
}

function optional(value: string) {
  return value.trim() || undefined;
}

export async function registerAction(formData: FormData) {
  const name = value(formData, "name").trim();
  const email = value(formData, "email").trim().toLowerCase();
  const password = value(formData, "password");
  const projectName = value(formData, "projectName").trim();
  if (!name || name.length > 120 || !projectName || projectName.length > 160 || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email) || password.length < 10) {
    redirect("/login?error=registration");
  }
  if (await prisma.user.findUnique({ where: { email } })) redirect("/login?error=exists");

  const passwordHash = await bcrypt.hash(password, 12);
  const user = await prisma.user.create({ data: { name, email, passwordHash } });
  const project = await prisma.project.create({
    data: {
      ownerId: user.id,
      name: projectName,
      phases: { create: defaultPhases.map((phaseName, order) => ({ name: phaseName, order })) },
    },
  });
  await prisma.auditEvent.create({
    data: { projectId: project.id, userId: user.id, action: "PROJECT_CREATED", entity: "Project" },
  });
  redirect("/login?registered=1");
}

export async function createProjectAction(formData: FormData) {
  const session = await getServerSession(authOptions);
  if (!session?.user?.id) redirect("/login");
  const userId = session.user.id;
  if (await prisma.project.findFirst({ where: { ownerId: userId } })) redirect("/");
  const name = value(formData, "name").trim();
  if (!name) redirect("/setup?error=name");
  await prisma.project.create({
    data: {
      ownerId: userId,
      name,
      phases: { create: defaultPhases.map((phaseName, order) => ({ name: phaseName, order })) },
    },
  });
  redirect("/");
}

export async function removeDemoDataAction(formData: FormData) {
  const { project, userId } = await ownedProject();
  if (!project.isDemo || value(formData, "confirmed") !== "yes") redirect("/settings?error=notdemo");
  await prisma.$transaction(async tx => {
    const materials = await tx.materialDelivery.findMany({ where: { projectId: project.id }, select: { id: true } });
    const expenses = await tx.expense.findMany({ where: { projectId: project.id }, select: { id: true } });
    await tx.materialPayment.deleteMany({ where: { deliveryId: { in: materials.map(m => m.id) } } });
    await tx.expensePayment.deleteMany({ where: { expenseId: { in: expenses.map(e => e.id) } } });
    await tx.progressUpdate.deleteMany({ where: { projectId: project.id } });
    await tx.materialDelivery.deleteMany({ where: { projectId: project.id } });
    await tx.expense.deleteMany({ where: { projectId: project.id } });
    await tx.supplier.deleteMany({ where: { projectId: project.id } });
    await tx.constructionPhase.updateMany({
      where: { projectId: project.id },
      data: { budget: null, progress: new Prisma.Decimal(0), status: "NOT_STARTED", archivedAt: null },
    });
    await tx.project.update({ where: { id: project.id }, data: { isDemo: false } });
    await tx.auditEvent.create({
      data: { projectId: project.id, userId, action: "DEMO_DATA_REMOVED", entity: "Project" },
    });
  });
  revalidatePath("/");
  revalidatePath("/settings");
  redirect("/settings?success=demo-removed");
}

export async function createMaterialAction(formData: FormData) {
  const { project, userId } = await ownedProject();
  const parsed = materialSchema.safeParse({
    date: value(formData, "date"),
    phaseId: value(formData, "phaseId"),
    material: value(formData, "material"),
    quantity: value(formData, "quantity"),
    unit: value(formData, "unit"),
    unitCost: value(formData, "unitCost"),
    supplierId: value(formData, "supplierId"),
    initialPaid: value(formData, "initialPaid") || "0",
    notes: value(formData, "notes"),
  });
  if (!parsed.success) redirect("/materials?error=validation");
  const data = parsed.data;
  const phase = await prisma.constructionPhase.findFirst({
    where: { id: data.phaseId, projectId: project.id, archivedAt: null },
  });
  if (!phase) redirect("/materials?error=phase");
  if (data.supplierId) {
    const supplier = await prisma.supplier.findFirst({
      where: { id: data.supplierId, projectId: project.id, archivedAt: null },
    });
    if (!supplier) redirect("/materials?error=supplier");
  }
  const total = materialTotal(data.quantity, data.unitCost);
  const paid = new Prisma.Decimal(data.initialPaid);
  if (paid.gt(total)) redirect("/materials?error=overpayment");
  if (isHighValue(total, project.highValueThreshold) && value(formData, "confirmed") !== "yes") {
    redirect("/materials?error=confirm");
  }
  const deliveryId = `mat_${crypto.randomUUID().replace(/-/g, "").slice(0, 20)}`;
  await prisma.$transaction(async (tx) => {
    await tx.materialDelivery.create({
      data: {
        id: deliveryId,
        projectId: project.id,
        phaseId: phase.id,
        supplierId: data.supplierId || null,
        date: new Date(`${data.date}T12:00:00.000Z`),
        material: data.material,
        quantity: new Prisma.Decimal(data.quantity),
        unit: data.unit,
        unitCost: new Prisma.Decimal(data.unitCost),
        notes: optional(data.notes ?? ""),
      },
    });
    if (paid.gt(0)) {
      await tx.materialPayment.create({
        data: {
          deliveryId,
          date: new Date(`${data.date}T12:00:00.000Z`),
          amount: paid,
          idempotencyKey: `initial_${crypto.randomUUID()}`,
        },
      });
    }
    await tx.auditEvent.create({
      data: { projectId: project.id, userId, action: "MATERIAL_CREATED", entity: "MaterialDelivery", entityId: deliveryId },
    });
  });
  revalidatePath("/");
  revalidatePath("/materials");
  redirect("/materials?success=added");
}

export async function createExpenseAction(formData: FormData) {
  const { project, userId } = await ownedProject();
  const parsed = expenseSchema.safeParse({
    date: value(formData, "date"),
    phaseId: value(formData, "phaseId"),
    description: value(formData, "description"),
    category: value(formData, "category"),
    customCategory: value(formData, "customCategory"),
    amount: value(formData, "amount"),
    payee: value(formData, "payee"),
    initialPaid: value(formData, "initialPaid") || "0",
    notes: value(formData, "notes"),
  });
  if (!parsed.success) redirect("/expenses?error=validation");
  const data = parsed.data;
  if (data.phaseId && !(await prisma.constructionPhase.findFirst({
    where: { id: data.phaseId, projectId: project.id, archivedAt: null },
  }))) redirect("/expenses?error=phase");
  const amount = new Prisma.Decimal(data.amount);
  const paid = new Prisma.Decimal(data.initialPaid);
  if (paid.gt(amount)) redirect("/expenses?error=overpayment");
  if (isHighValue(amount, project.highValueThreshold) && value(formData, "confirmed") !== "yes") {
    redirect("/expenses?error=confirm");
  }
  const expenseId = `exp_${crypto.randomUUID().replace(/-/g, "").slice(0, 20)}`;
  await prisma.$transaction(async (tx) => {
    await tx.expense.create({
      data: {
        id: expenseId,
        projectId: project.id,
        phaseId: data.phaseId || null,
        date: new Date(`${data.date}T12:00:00.000Z`),
        description: data.description,
        category: data.category,
        customCategory: optional(data.customCategory ?? ""),
        amount,
        payee: optional(data.payee ?? ""),
        notes: optional(data.notes ?? ""),
      },
    });
    if (paid.gt(0)) {
      await tx.expensePayment.create({
        data: {
          expenseId,
          date: new Date(`${data.date}T12:00:00.000Z`),
          amount: paid,
          idempotencyKey: `initial_${crypto.randomUUID()}`,
        },
      });
    }
    await tx.auditEvent.create({
      data: { projectId: project.id, userId, action: "EXPENSE_CREATED", entity: "Expense", entityId: expenseId },
    });
  });
  revalidatePath("/");
  revalidatePath("/expenses");
  redirect("/expenses?success=added");
}

export async function recordPaymentAction(formData: FormData) {
  const { project, userId } = await ownedProject();
  const parsed = paymentSchema.safeParse({
    type: value(formData, "type"),
    targetId: value(formData, "targetId"),
    date: value(formData, "date"),
    amount: value(formData, "amount"),
    reference: value(formData, "reference"),
  });
  if (!parsed.success) redirect("/payments?error=validation");
  const data = parsed.data;
  const key = value(formData, "idempotencyKey") || crypto.randomUUID();
  if (!/^[\w-]{1,100}$/.test(key)) redirect("/payments?error=validation");
  try {
    await prisma.$transaction(async (tx) => {
      if (data.type === "material") {
        const target = await tx.materialDelivery.findFirst({
          where: { id: data.targetId, projectId: project.id },
          include: { payments: true },
        });
        if (!target) throw new Error("NOT_FOUND");
        const total = materialTotal(target.quantity, target.unitCost);
        const paid = target.payments.reduce((sum, p) => sum.add(p.amount), new Prisma.Decimal(0));
        if (new Prisma.Decimal(data.amount).gt(total.sub(paid))) throw new Error("OVERPAYMENT");
        await tx.materialPayment.create({
          data: {
            deliveryId: target.id,
            date: new Date(`${data.date}T12:00:00.000Z`),
            amount: new Prisma.Decimal(data.amount),
            reference: optional(data.reference ?? ""),
            idempotencyKey: key,
          },
        });
      } else {
        const target = await tx.expense.findFirst({
          where: { id: data.targetId, projectId: project.id },
          include: { payments: true },
        });
        if (!target) throw new Error("NOT_FOUND");
        const paid = target.payments.reduce((sum, p) => sum.add(p.amount), new Prisma.Decimal(0));
        if (new Prisma.Decimal(data.amount).gt(target.amount.sub(paid))) throw new Error("OVERPAYMENT");
        await tx.expensePayment.create({
          data: {
            expenseId: target.id,
            date: new Date(`${data.date}T12:00:00.000Z`),
            amount: new Prisma.Decimal(data.amount),
            reference: optional(data.reference ?? ""),
            idempotencyKey: key,
          },
        });
      }
      await tx.auditEvent.create({
        data: { projectId: project.id, userId, action: "PAYMENT_RECORDED", entity: data.type, entityId: data.targetId },
      });
    }, { isolationLevel: Prisma.TransactionIsolationLevel.Serializable });
  } catch (error) {
    if (error instanceof Error && error.message === "OVERPAYMENT") redirect("/payments?error=overpayment");
    if (error instanceof Error && error.message === "NOT_FOUND") redirect("/payments?error=notfound");
    if (error instanceof Prisma.PrismaClientKnownRequestError && error.code === "P2002") {
      redirect("/payments?success=duplicate");
    }
    if (error instanceof Prisma.PrismaClientKnownRequestError && error.code === "P2034") {
      redirect("/payments?error=retry");
    }
    throw error;
  }
  revalidatePath("/");
  revalidatePath("/payments");
  redirect("/payments?success=paid");
}

export async function updateProgressAction(formData: FormData) {
  const { project, userId } = await ownedProject();
  const parsed = phaseProgressSchema.safeParse({
    phaseId: value(formData, "phaseId"),
    progress: value(formData, "progress"),
    status: value(formData, "status"),
    note: value(formData, "note"),
  });
  if (!parsed.success) redirect("/phases?error=validation");
  const data = parsed.data;
  const phase = await prisma.constructionPhase.findFirst({
    where: { id: data.phaseId, projectId: project.id, archivedAt: null },
  });
  if (!phase) redirect("/phases?error=phase");
  await prisma.$transaction([
    prisma.constructionPhase.update({
      where: { id: phase.id },
      data: { progress: new Prisma.Decimal(data.progress), status: data.status },
    }),
    prisma.progressUpdate.create({
      data: {
        projectId: project.id,
        phaseId: phase.id,
        progress: new Prisma.Decimal(data.progress),
        status: data.status,
        note: optional(data.note ?? ""),
        updatedById: userId,
      },
    }),
    prisma.auditEvent.create({
      data: { projectId: project.id, userId, action: "PHASE_PROGRESS_UPDATED", entity: "ConstructionPhase", entityId: phase.id },
    }),
  ]);
  revalidatePath("/");
  revalidatePath("/phases");
  redirect("/phases?success=updated");
}

export async function createSupplierAction(formData: FormData) {
  const { project, userId } = await ownedProject();
  const parsed = supplierSchema.safeParse({
    name: value(formData, "name"),
    contact: value(formData, "contact"),
    phone: value(formData, "phone"),
    notes: value(formData, "notes"),
  });
  if (!parsed.success) redirect("/suppliers?error=name");
  const supplier = await prisma.supplier.create({
    data: {
      projectId: project.id,
      name: parsed.data.name,
      contact: optional(parsed.data.contact ?? ""),
      phone: optional(parsed.data.phone ?? ""),
      notes: optional(parsed.data.notes ?? ""),
    },
  });
  await prisma.auditEvent.create({
    data: { projectId: project.id, userId, action: "SUPPLIER_CREATED", entity: "Supplier", entityId: supplier.id },
  });
  revalidatePath("/suppliers");
  revalidatePath("/materials");
  redirect("/suppliers?success=added");
}

export async function archiveSupplierAction(formData: FormData) {
  const { project, userId } = await ownedProject();
  const supplierId = value(formData, "supplierId");
  const supplier = await prisma.supplier.findFirst({ where: { id: supplierId, projectId: project.id, archivedAt: null } });
  if (!supplier) redirect("/suppliers?error=notfound");
  await prisma.$transaction([
    prisma.supplier.update({ where: { id: supplier.id }, data: { archivedAt: new Date() } }),
    prisma.auditEvent.create({ data: { projectId: project.id, userId, action: "SUPPLIER_ARCHIVED", entity: "Supplier", entityId: supplier.id } }),
  ]);
  revalidatePath("/suppliers");
  revalidatePath("/materials");
  redirect("/suppliers?success=archived");
}

export async function createPhaseAction(formData: FormData) {
  const { project, userId } = await ownedProject();
  const name = value(formData, "name").trim();
  const budget = value(formData, "budget").trim();
  if (!name || name.length > 120 || (budget && !/^\d{1,17}(\.\d{1,2})?$/.test(budget))) redirect("/phases?error=validation");
  const last = await prisma.constructionPhase.findFirst({ where: { projectId: project.id }, orderBy: { order: "desc" }, select: { order: true } });
  await prisma.$transaction(async tx => {
    const phase = await tx.constructionPhase.create({
      data: { projectId: project.id, name, order: (last?.order ?? -1) + 1, budget: budget ? new Prisma.Decimal(budget) : null },
    });
    await tx.auditEvent.create({ data: { projectId: project.id, userId, action: "PHASE_CREATED", entity: "ConstructionPhase", entityId: phase.id } });
  });
  revalidatePath("/");
  revalidatePath("/phases");
  redirect("/phases?success=created");
}

export async function updatePhaseDetailsAction(formData: FormData) {
  const { project, userId } = await ownedProject();
  const phaseId = value(formData, "phaseId");
  const name = value(formData, "name").trim();
  const budget = value(formData, "budget").trim();
  if (!name || name.length > 120 || (budget && !/^\d{1,17}(\.\d{1,2})?$/.test(budget))) redirect("/phases?error=validation");
  const phase = await prisma.constructionPhase.findFirst({ where: { id: phaseId, projectId: project.id, archivedAt: null } });
  if (!phase) redirect("/phases?error=phase");
  await prisma.$transaction([
    prisma.constructionPhase.update({ where: { id: phase.id }, data: { name, budget: budget ? new Prisma.Decimal(budget) : null } }),
    prisma.auditEvent.create({ data: { projectId: project.id, userId, action: "PHASE_UPDATED", entity: "ConstructionPhase", entityId: phase.id } }),
  ]);
  revalidatePath("/");
  revalidatePath("/phases");
  redirect("/phases?success=updated");
}

export async function archivePhaseAction(formData: FormData) {
  const { project, userId } = await ownedProject();
  const phaseId = value(formData, "phaseId");
  const phase = await prisma.constructionPhase.findFirst({ where: { id: phaseId, projectId: project.id, archivedAt: null } });
  if (!phase) redirect("/phases?error=phase");
  await prisma.$transaction([
    prisma.constructionPhase.update({ where: { id: phase.id }, data: { archivedAt: new Date() } }),
    prisma.auditEvent.create({ data: { projectId: project.id, userId, action: "PHASE_ARCHIVED", entity: "ConstructionPhase", entityId: phase.id } }),
  ]);
  revalidatePath("/");
  revalidatePath("/phases");
  revalidatePath("/materials");
  revalidatePath("/expenses");
  redirect("/phases?success=archived");
}

export async function updateProjectAction(formData: FormData) {
  const { project, userId } = await ownedProject();
  const parsed = projectSettingsSchema.safeParse({
    name: value(formData, "name"),
    budget: value(formData, "budget"),
    highValueThreshold: value(formData, "highValueThreshold"),
    currency: value(formData, "currency"),
  });
  if (!parsed.success) redirect("/settings?error=validation");
  await prisma.$transaction([
    prisma.project.update({
      where: { id: project.id },
      data: {
        name: parsed.data.name,
        currency: parsed.data.currency,
        budget: new Prisma.Decimal(parsed.data.budget),
        highValueThreshold: new Prisma.Decimal(parsed.data.highValueThreshold),
      },
    }),
    prisma.auditEvent.create({
      data: { projectId: project.id, userId, action: "PROJECT_SETTINGS_UPDATED", entity: "Project", entityId: project.id },
    }),
  ]);
  revalidatePath("/");
  revalidatePath("/settings");
  redirect("/settings?success=saved");
}
