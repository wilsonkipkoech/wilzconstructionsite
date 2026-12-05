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
  paymentEditSchema,
  paymentSchema,
  phaseProgressSchema,
  projectSettingsSchema,
  supplierSchema,
  toFieldErrors,
  type FieldErrors,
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

/**
 * Result of record actions called from client forms. On success they return `redirectTo` instead of
 * calling `redirect()`, because a redirect thrown inside an awaited client call rejects the promise.
 */
export type FormResult = { ok?: boolean; error?: string; message?: string; fieldErrors?: FieldErrors; redirectTo?: string } | undefined;

function parseMaterial(formData: FormData) {
  return materialSchema.safeParse({
    date: value(formData, "date"),
    phaseId: value(formData, "phaseId"),
    material: value(formData, "material"),
    quantity: value(formData, "quantity"),
    unit: value(formData, "unit"),
    unitCost: value(formData, "unitCost"),
    supplierId: value(formData, "supplierId"),
    notes: value(formData, "notes"),
    paymentStatus: value(formData, "paymentStatus") || undefined,
  });
}

function parseExpense(formData: FormData) {
  return expenseSchema.safeParse({
    date: value(formData, "date"),
    phaseId: value(formData, "phaseId"),
    description: value(formData, "description"),
    category: value(formData, "category"),
    customCategory: value(formData, "customCategory"),
    amount: value(formData, "amount"),
    payee: value(formData, "payee"),
    notes: value(formData, "notes"),
  });
}

function invalid(error: Parameters<typeof toFieldErrors>[0]): FormResult {
  return { error: "Please fix the highlighted fields.", fieldErrors: toFieldErrors(error) };
}

const dateValue = (date: string) => new Date(`${date}T12:00:00.000Z`);
const newId = (prefix: string) => `${prefix}_${crypto.randomUUID().replace(/-/g, "").slice(0, 20)}`;

function revalidateCosts(path: string) {
  revalidatePath("/");
  revalidatePath(path);
  revalidatePath("/payments");
  revalidatePath("/reports");
}

/** Phases/suppliers must be active, unless the record already pointed at them (editing an older record). */
async function checkMaterialLinks(projectId: string, phaseId: string, supplierId: string | undefined, current?: { phaseId: string; supplierId: string | null }): Promise<FormResult | null> {
  if (phaseId !== current?.phaseId) {
    const phase = await prisma.constructionPhase.findFirst({ where: { id: phaseId, projectId, archivedAt: null } });
    if (!phase) return { error: "Select a valid construction phase.", fieldErrors: { phaseId: "Select a valid construction phase." } };
  }
  if (supplierId && supplierId !== current?.supplierId) {
    const supplier = await prisma.supplier.findFirst({ where: { id: supplierId, projectId, archivedAt: null } });
    if (!supplier) return { error: "Select a valid supplier.", fieldErrors: { supplierId: "Select a valid supplier." } };
  }
  return null;
}

export async function createMaterialAction(formData: FormData): Promise<FormResult> {
  const { project, userId } = await ownedProject();
  const parsed = parseMaterial(formData);
  if (!parsed.success) return invalid(parsed.error);
  const data = parsed.data;
  const linkError = await checkMaterialLinks(project.id, data.phaseId, data.supplierId);
  if (linkError) return linkError;
  const total = materialTotal(data.quantity, data.unitCost);
  if (isHighValue(total, project.highValueThreshold) && value(formData, "confirmed") !== "yes") {
    return { error: "High-value material needs confirmation. Review the details and save again." };
  }
  const id = newId("mat");
  try {
    await prisma.$transaction([
      prisma.materialDelivery.create({
        data: {
          id,
          projectId: project.id,
          phaseId: data.phaseId,
          supplierId: data.supplierId || null,
          date: dateValue(data.date),
          material: data.material,
          quantity: new Prisma.Decimal(data.quantity),
          unit: data.unit,
          unitCost: new Prisma.Decimal(data.unitCost),
          notes: optional(data.notes ?? ""),
        },
      }),
      ...(data.paymentStatus === "PAID" ? [prisma.materialPayment.create({
        data: { deliveryId: id, date: dateValue(data.date), amount: total, reference: "Paid on delivery", idempotencyKey: `paid_${crypto.randomUUID()}` },
      })] : []),
      prisma.auditEvent.create({
        data: { projectId: project.id, userId, action: "MATERIAL_CREATED", entity: "MaterialDelivery", entityId: id },
      }),
      ...(data.paymentStatus === "PAID" ? [prisma.auditEvent.create({
        data: { projectId: project.id, userId, action: "PAYMENT_RECORDED", entity: "material", entityId: id },
      })] : []),
    ]);
  } catch {
    return { error: "Could not save the material. Please try again." };
  }
  revalidateCosts("/materials");
  return { ok: true, redirectTo: "/materials?success=added" };
}

export async function updateMaterialAction(formData: FormData): Promise<FormResult> {
  const { project, userId } = await ownedProject();
  const id = value(formData, "id");
  const version = Number(value(formData, "version"));
  const parsed = parseMaterial(formData);
  if (!parsed.success) return invalid(parsed.error);
  const data = parsed.data;
  const existing = await prisma.materialDelivery.findFirst({ where: { id, projectId: project.id }, include: { payments: true } });
  if (!existing) return { error: "This material no longer exists." };
  const linkError = await checkMaterialLinks(project.id, data.phaseId, data.supplierId, existing);
  if (linkError) return linkError;
  const total = materialTotal(data.quantity, data.unitCost);
  const paid = existing.payments.reduce((sum, p) => sum.add(p.amount), new Prisma.Decimal(0));
  if (total.lt(paid)) {
    const message = `Total cost cannot be less than the ${paid.toFixed(2)} already paid.`;
    return { error: message, fieldErrors: { quantity: message, unitCost: message } };
  }
  if (isHighValue(total, project.highValueThreshold) && value(formData, "confirmed") !== "yes") {
    return { error: "High-value material needs confirmation. Review the details and save again." };
  }
  try {
    const result = await prisma.$transaction(async tx => {
      const updated = await tx.materialDelivery.updateMany({
        where: { id, projectId: project.id, version },
        data: {
          phaseId: data.phaseId,
          supplierId: data.supplierId || null,
          date: dateValue(data.date),
          material: data.material,
          quantity: new Prisma.Decimal(data.quantity),
          unit: data.unit,
          unitCost: new Prisma.Decimal(data.unitCost),
          notes: data.notes?.trim() || null,
          version: { increment: 1 },
        },
      });
      if (updated.count === 0) return "STALE";
      await tx.auditEvent.create({
        data: { projectId: project.id, userId, action: "MATERIAL_UPDATED", entity: "MaterialDelivery", entityId: id },
      });
      // Marking an edited material as Paid settles whatever is still outstanding.
      if (data.paymentStatus === "PAID" && total.gt(paid)) {
        await tx.materialPayment.create({
          data: { deliveryId: id, date: dateValue(new Date().toISOString().slice(0, 10)), amount: total.sub(paid), reference: "Marked as paid", idempotencyKey: `paid_${crypto.randomUUID()}` },
        });
        await tx.auditEvent.create({ data: { projectId: project.id, userId, action: "PAYMENT_RECORDED", entity: "material", entityId: id } });
      }
      return "OK";
    });
    if (result === "STALE") return { error: "This material was changed elsewhere. Reload the page and try again." };
  } catch {
    return { error: "Could not update the material. Please try again." };
  }
  revalidateCosts("/materials");
  return { ok: true, redirectTo: "/materials?success=updated" };
}

export async function deleteMaterialAction(id: string): Promise<FormResult> {
  const { project, userId } = await ownedProject();
  const existing = await prisma.materialDelivery.findFirst({ where: { id, projectId: project.id } });
  if (!existing) return { error: "This material no longer exists." };
  try {
    await prisma.$transaction([
      prisma.materialPayment.deleteMany({ where: { deliveryId: id } }),
      prisma.materialDelivery.delete({ where: { id } }),
      prisma.auditEvent.create({
        data: { projectId: project.id, userId, action: "MATERIAL_DELETED", entity: "MaterialDelivery", entityId: id },
      }),
    ]);
  } catch {
    return { error: "Could not delete the material. Please try again." };
  }
  revalidateCosts("/materials");
  return { ok: true, message: `"${existing.material}" was deleted.` };
}

async function checkExpensePhase(projectId: string, phaseId: string | undefined, currentPhaseId?: string | null): Promise<FormResult | null> {
  if (!phaseId || phaseId === currentPhaseId) return null;
  const phase = await prisma.constructionPhase.findFirst({ where: { id: phaseId, projectId, archivedAt: null } });
  return phase ? null : { error: "Select a valid construction phase.", fieldErrors: { phaseId: "Select a valid construction phase." } };
}

export async function createExpenseAction(formData: FormData): Promise<FormResult> {
  const { project, userId } = await ownedProject();
  const parsed = parseExpense(formData);
  if (!parsed.success) return invalid(parsed.error);
  const data = parsed.data;
  const phaseError = await checkExpensePhase(project.id, data.phaseId);
  if (phaseError) return phaseError;
  const amount = new Prisma.Decimal(data.amount);
  if (isHighValue(amount, project.highValueThreshold) && value(formData, "confirmed") !== "yes") {
    return { error: "High-value expense needs confirmation. Review the details and save again." };
  }
  const id = newId("exp");
  try {
    await prisma.$transaction([
      prisma.expense.create({
        data: {
          id,
          projectId: project.id,
          phaseId: data.phaseId || null,
          date: dateValue(data.date),
          description: data.description,
          category: data.category,
          customCategory: optional(data.customCategory ?? ""),
          amount,
          payee: optional(data.payee ?? ""),
          notes: optional(data.notes ?? ""),
        },
      }),
      prisma.auditEvent.create({
        data: { projectId: project.id, userId, action: "EXPENSE_CREATED", entity: "Expense", entityId: id },
      }),
    ]);
  } catch {
    return { error: "Could not save the expense. Please try again." };
  }
  revalidateCosts("/expenses");
  return { ok: true, redirectTo: "/expenses?success=added" };
}

export async function updateExpenseAction(formData: FormData): Promise<FormResult> {
  const { project, userId } = await ownedProject();
  const id = value(formData, "id");
  const version = Number(value(formData, "version"));
  const parsed = parseExpense(formData);
  if (!parsed.success) return invalid(parsed.error);
  const data = parsed.data;
  const existing = await prisma.expense.findFirst({ where: { id, projectId: project.id }, include: { payments: true } });
  if (!existing) return { error: "This expense no longer exists." };
  const phaseError = await checkExpensePhase(project.id, data.phaseId, existing.phaseId);
  if (phaseError) return phaseError;
  const amount = new Prisma.Decimal(data.amount);
  const paid = existing.payments.reduce((sum, p) => sum.add(p.amount), new Prisma.Decimal(0));
  if (amount.lt(paid)) {
    const message = `Cost cannot be less than the ${paid.toFixed(2)} already paid.`;
    return { error: message, fieldErrors: { amount: message } };
  }
  if (isHighValue(amount, project.highValueThreshold) && value(formData, "confirmed") !== "yes") {
    return { error: "High-value expense needs confirmation. Review the details and save again." };
  }
  try {
    const result = await prisma.$transaction(async tx => {
      const updated = await tx.expense.updateMany({
        where: { id, projectId: project.id, version },
        data: {
          phaseId: data.phaseId || null,
          date: dateValue(data.date),
          description: data.description,
          category: data.category,
          customCategory: data.customCategory?.trim() || null,
          amount,
          payee: data.payee?.trim() || null,
          notes: data.notes?.trim() || null,
          version: { increment: 1 },
        },
      });
      if (updated.count === 0) return "STALE";
      await tx.auditEvent.create({
        data: { projectId: project.id, userId, action: "EXPENSE_UPDATED", entity: "Expense", entityId: id },
      });
      return "OK";
    });
    if (result === "STALE") return { error: "This expense was changed elsewhere. Reload the page and try again." };
  } catch {
    return { error: "Could not update the expense. Please try again." };
  }
  revalidateCosts("/expenses");
  return { ok: true, redirectTo: "/expenses?success=updated" };
}

export async function deleteExpenseAction(id: string): Promise<FormResult> {
  const { project, userId } = await ownedProject();
  const existing = await prisma.expense.findFirst({ where: { id, projectId: project.id } });
  if (!existing) return { error: "This expense no longer exists." };
  try {
    await prisma.$transaction([
      prisma.expensePayment.deleteMany({ where: { expenseId: id } }),
      prisma.expense.delete({ where: { id } }),
      prisma.auditEvent.create({
        data: { projectId: project.id, userId, action: "EXPENSE_DELETED", entity: "Expense", entityId: id },
      }),
    ]);
  } catch {
    return { error: "Could not delete the expense. Please try again." };
  }
  revalidateCosts("/expenses");
  return { ok: true, message: `"${existing.description}" was deleted.` };
}

/**
 * Settles a cost in full: records one payment for its remaining balance (dated today).
 * Serializable so a concurrent payment can't push it into overpayment.
 */
export async function markAsPaidAction(type: "material" | "expense", id: string): Promise<FormResult> {
  const { project, userId } = await ownedProject();
  if (type !== "material" && type !== "expense") return { error: "Unknown transaction type." };
  const today = dateValue(new Date().toISOString().slice(0, 10));
  try {
    const label = await prisma.$transaction(async tx => {
      if (type === "material") {
        const target = await tx.materialDelivery.findFirst({ where: { id, projectId: project.id }, include: { payments: true } });
        if (!target) throw new Error("NOT_FOUND");
        const due = materialTotal(target.quantity, target.unitCost).sub(target.payments.reduce((s, p) => s.add(p.amount), new Prisma.Decimal(0)));
        if (due.lte(0)) throw new Error("ALREADY_PAID");
        await tx.materialPayment.create({ data: { deliveryId: id, date: today, amount: due, reference: "Marked as paid", idempotencyKey: `paid_${crypto.randomUUID()}` } });
        await tx.auditEvent.create({ data: { projectId: project.id, userId, action: "PAYMENT_RECORDED", entity: "material", entityId: id } });
        return target.material;
      }
      const target = await tx.expense.findFirst({ where: { id, projectId: project.id }, include: { payments: true } });
      if (!target) throw new Error("NOT_FOUND");
      const due = target.amount.sub(target.payments.reduce((s, p) => s.add(p.amount), new Prisma.Decimal(0)));
      if (due.lte(0)) throw new Error("ALREADY_PAID");
      await tx.expensePayment.create({ data: { expenseId: id, date: today, amount: due, reference: "Marked as paid", idempotencyKey: `paid_${crypto.randomUUID()}` } });
      await tx.auditEvent.create({ data: { projectId: project.id, userId, action: "PAYMENT_RECORDED", entity: "expense", entityId: id } });
      return target.description;
    }, { isolationLevel: Prisma.TransactionIsolationLevel.Serializable });
    revalidateCosts(type === "material" ? "/materials" : "/expenses");
    return { ok: true, message: `"${label}" marked as paid.` };
  } catch (error) {
    if (error instanceof Error && error.message === "NOT_FOUND") return { error: "This transaction no longer exists." };
    if (error instanceof Error && error.message === "ALREADY_PAID") return { error: "This is already fully paid." };
    if (error instanceof Prisma.PrismaClientKnownRequestError && error.code === "P2034") return { error: "Another payment was recorded at the same time. Refresh and try again." };
    return { error: "Could not update the payment status. Please try again." };
  }
}

const sumPaid = (payments: { amount: Prisma.Decimal }[]) => payments.reduce((sum, p) => sum.add(p.amount), new Prisma.Decimal(0));

function paymentError(error: unknown, fallback: string): FormResult {
  if (error instanceof Error && error.message === "OVERPAYMENT") return { error: "Amount exceeds the outstanding balance.", fieldErrors: { amount: "Amount exceeds the outstanding balance." } };
  if (error instanceof Error && error.message === "NOT_FOUND") return { error: "This transaction or payment no longer exists." };
  if (error instanceof Prisma.PrismaClientKnownRequestError && error.code === "P2034") return { error: "Another payment was recorded at the same time. Refresh and try again." };
  return { error: fallback };
}

/** Records a payment against one cost. Idempotent via `idempotencyKey`; serializable to prevent overpayment races. */
export async function recordPaymentAction(formData: FormData): Promise<FormResult> {
  const { project, userId } = await ownedProject();
  const parsed = paymentSchema.safeParse({
    type: value(formData, "type"),
    targetId: value(formData, "targetId"),
    date: value(formData, "date"),
    amount: value(formData, "amount"),
    reference: value(formData, "reference"),
  });
  if (!parsed.success) return invalid(parsed.error);
  const data = parsed.data;
  const key = value(formData, "idempotencyKey") || crypto.randomUUID();
  if (!/^[\w-]{1,100}$/.test(key)) return { error: "Invalid request. Reload the page and try again." };
  const amount = new Prisma.Decimal(data.amount);
  try {
    await prisma.$transaction(async (tx) => {
      if (data.type === "material") {
        const target = await tx.materialDelivery.findFirst({ where: { id: data.targetId, projectId: project.id }, include: { payments: true } });
        if (!target) throw new Error("NOT_FOUND");
        if (amount.gt(materialTotal(target.quantity, target.unitCost).sub(sumPaid(target.payments)))) throw new Error("OVERPAYMENT");
        await tx.materialPayment.create({ data: { deliveryId: target.id, date: dateValue(data.date), amount, reference: optional(data.reference ?? ""), idempotencyKey: key } });
      } else {
        const target = await tx.expense.findFirst({ where: { id: data.targetId, projectId: project.id }, include: { payments: true } });
        if (!target) throw new Error("NOT_FOUND");
        if (amount.gt(target.amount.sub(sumPaid(target.payments)))) throw new Error("OVERPAYMENT");
        await tx.expensePayment.create({ data: { expenseId: target.id, date: dateValue(data.date), amount, reference: optional(data.reference ?? ""), idempotencyKey: key } });
      }
      await tx.auditEvent.create({ data: { projectId: project.id, userId, action: "PAYMENT_RECORDED", entity: data.type, entityId: data.targetId } });
    }, { isolationLevel: Prisma.TransactionIsolationLevel.Serializable });
  } catch (error) {
    // Same idempotency key already stored: the first submission succeeded, so treat as success.
    if (error instanceof Prisma.PrismaClientKnownRequestError && error.code === "P2002") return { ok: true, redirectTo: "/payments?success=duplicate" };
    return paymentError(error, "Could not record the payment. Please try again.");
  }
  revalidateCosts(data.type === "material" ? "/materials" : "/expenses");
  return { ok: true, redirectTo: "/payments?success=paid" };
}

/** Edits an existing payment's date, amount, or reference. The new amount may not overpay its cost. */
export async function updatePaymentAction(formData: FormData): Promise<FormResult> {
  const { project, userId } = await ownedProject();
  const kind = value(formData, "kind");
  const id = value(formData, "id");
  if (kind !== "material" && kind !== "expense") return { error: "Unknown payment type." };
  const parsed = paymentEditSchema.safeParse({ date: value(formData, "date"), amount: value(formData, "amount"), reference: value(formData, "reference") });
  if (!parsed.success) return invalid(parsed.error);
  const data = parsed.data;
  const amount = new Prisma.Decimal(data.amount);
  const fields = { date: dateValue(data.date), amount, reference: data.reference?.trim() || null };
  try {
    await prisma.$transaction(async tx => {
      if (kind === "material") {
        const payment = await tx.materialPayment.findFirst({ where: { id, delivery: { projectId: project.id } }, include: { delivery: { include: { payments: true } } } });
        if (!payment) throw new Error("NOT_FOUND");
        const others = sumPaid(payment.delivery.payments.filter(p => p.id !== id));
        if (amount.gt(materialTotal(payment.delivery.quantity, payment.delivery.unitCost).sub(others))) throw new Error("OVERPAYMENT");
        await tx.materialPayment.update({ where: { id }, data: fields });
      } else {
        const payment = await tx.expensePayment.findFirst({ where: { id, expense: { projectId: project.id } }, include: { expense: { include: { payments: true } } } });
        if (!payment) throw new Error("NOT_FOUND");
        const others = sumPaid(payment.expense.payments.filter(p => p.id !== id));
        if (amount.gt(payment.expense.amount.sub(others))) throw new Error("OVERPAYMENT");
        await tx.expensePayment.update({ where: { id }, data: fields });
      }
      await tx.auditEvent.create({ data: { projectId: project.id, userId, action: "PAYMENT_UPDATED", entity: kind, entityId: id } });
    }, { isolationLevel: Prisma.TransactionIsolationLevel.Serializable });
  } catch (error) {
    return paymentError(error, "Could not update the payment. Please try again.");
  }
  revalidateCosts(kind === "material" ? "/materials" : "/expenses");
  return { ok: true, redirectTo: "/payments?success=payment-updated" };
}

/** Deletes one payment; the cost's outstanding balance increases by its amount. */
export async function deletePaymentAction(kind: "material" | "expense", id: string): Promise<FormResult> {
  const { project, userId } = await ownedProject();
  try {
    if (kind === "material") {
      const payment = await prisma.materialPayment.findFirst({ where: { id, delivery: { projectId: project.id } } });
      if (!payment) return { error: "This payment no longer exists." };
      await prisma.$transaction([
        prisma.materialPayment.delete({ where: { id } }),
        prisma.auditEvent.create({ data: { projectId: project.id, userId, action: "PAYMENT_DELETED", entity: kind, entityId: id } }),
      ]);
    } else if (kind === "expense") {
      const payment = await prisma.expensePayment.findFirst({ where: { id, expense: { projectId: project.id } } });
      if (!payment) return { error: "This payment no longer exists." };
      await prisma.$transaction([
        prisma.expensePayment.delete({ where: { id } }),
        prisma.auditEvent.create({ data: { projectId: project.id, userId, action: "PAYMENT_DELETED", entity: kind, entityId: id } }),
      ]);
    } else return { error: "Unknown payment type." };
  } catch {
    return { error: "Could not delete the payment. Please try again." };
  }
  revalidateCosts(kind === "material" ? "/materials" : "/expenses");
  return { ok: true, message: "Payment deleted." };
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

function parseSupplier(formData: FormData) {
  return supplierSchema.safeParse({
    name: value(formData, "name"),
    contact: value(formData, "contact"),
    phone: value(formData, "phone"),
    notes: value(formData, "notes"),
  });
}

function revalidateSuppliers() {
  revalidatePath("/suppliers");
  revalidatePath("/materials");
}

export async function createSupplierAction(formData: FormData): Promise<FormResult> {
  const { project, userId } = await ownedProject();
  const parsed = parseSupplier(formData);
  if (!parsed.success) return invalid(parsed.error);
  const id = newId("sup");
  try {
    await prisma.$transaction([
      prisma.supplier.create({ data: { id, projectId: project.id, name: parsed.data.name, contact: optional(parsed.data.contact ?? ""), phone: optional(parsed.data.phone ?? ""), notes: optional(parsed.data.notes ?? "") } }),
      prisma.auditEvent.create({ data: { projectId: project.id, userId, action: "SUPPLIER_CREATED", entity: "Supplier", entityId: id } }),
    ]);
  } catch {
    return { error: "Could not save the supplier. Please try again." };
  }
  revalidateSuppliers();
  return { ok: true, redirectTo: "/suppliers?success=added" };
}

export async function updateSupplierAction(formData: FormData): Promise<FormResult> {
  const { project, userId } = await ownedProject();
  const id = value(formData, "id");
  const parsed = parseSupplier(formData);
  if (!parsed.success) return invalid(parsed.error);
  const existing = await prisma.supplier.findFirst({ where: { id, projectId: project.id } });
  if (!existing) return { error: "This supplier no longer exists." };
  try {
    await prisma.$transaction([
      prisma.supplier.update({ where: { id }, data: { name: parsed.data.name, contact: parsed.data.contact?.trim() || null, phone: parsed.data.phone?.trim() || null, notes: parsed.data.notes?.trim() || null } }),
      prisma.auditEvent.create({ data: { projectId: project.id, userId, action: "SUPPLIER_UPDATED", entity: "Supplier", entityId: id } }),
    ]);
  } catch {
    return { error: "Could not update the supplier. Please try again." };
  }
  revalidateSuppliers();
  return { ok: true, redirectTo: "/suppliers?success=updated" };
}

/** Archive hides a supplier from new materials; restore makes it selectable again. History is untouched. */
export async function setSupplierArchivedAction(id: string, archived: boolean): Promise<FormResult> {
  const { project, userId } = await ownedProject();
  const supplier = await prisma.supplier.findFirst({ where: { id, projectId: project.id } });
  if (!supplier) return { error: "This supplier no longer exists." };
  await prisma.$transaction([
    prisma.supplier.update({ where: { id }, data: { archivedAt: archived ? new Date() : null } }),
    prisma.auditEvent.create({ data: { projectId: project.id, userId, action: archived ? "SUPPLIER_ARCHIVED" : "SUPPLIER_RESTORED", entity: "Supplier", entityId: id } }),
  ]);
  revalidateSuppliers();
  return { ok: true, message: archived ? `"${supplier.name}" archived.` : `"${supplier.name}" restored.` };
}

/** Deletes a supplier. Its deliveries are kept and become "No supplier" (FK is ON DELETE SET NULL). */
export async function deleteSupplierAction(id: string): Promise<FormResult> {
  const { project, userId } = await ownedProject();
  const supplier = await prisma.supplier.findFirst({ where: { id, projectId: project.id } });
  if (!supplier) return { error: "This supplier no longer exists." };
  try {
    await prisma.$transaction([
      prisma.materialDelivery.updateMany({ where: { supplierId: id, projectId: project.id }, data: { supplierId: null } }),
      prisma.supplier.delete({ where: { id } }),
      prisma.auditEvent.create({ data: { projectId: project.id, userId, action: "SUPPLIER_DELETED", entity: "Supplier", entityId: id } }),
    ]);
  } catch {
    return { error: "Could not delete the supplier. Please try again." };
  }
  revalidateSuppliers();
  return { ok: true, message: `"${supplier.name}" was deleted.` };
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
