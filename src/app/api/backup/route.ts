import { Prisma } from "@prisma/client";
import { getServerSession } from "next-auth";
import { NextResponse } from "next/server";
import { authOptions } from "@/lib/auth";
import { backupSchema } from "@/lib/backup-schema";
import { prisma } from "@/lib/prisma";

export const runtime = "nodejs";
const MAX_BACKUP_BYTES = 10 * 1024 * 1024;
const dateOnly = (date: Date) => date.toISOString().slice(0, 10);

async function projectForUser() {
  const session = await getServerSession(authOptions);
  if (!session?.user?.id) return null;
  return prisma.project.findFirst({ where: { ownerId: session.user.id } }).then(project => project ? { project, userId: session.user.id } : null);
}

export async function GET() {
  const owned = await projectForUser();
  if (!owned) return NextResponse.json({ error: "Authentication required." }, { status: 401 });
  const { project } = owned;
  const [phases, suppliers, materials, expenses, progressUpdates] = await Promise.all([
    prisma.constructionPhase.findMany({ where: { projectId: project.id }, orderBy: { order: "asc" } }),
    prisma.supplier.findMany({ where: { projectId: project.id } }),
    prisma.materialDelivery.findMany({ where: { projectId: project.id }, include: { payments: true } }),
    prisma.expense.findMany({ where: { projectId: project.id }, include: { payments: true } }),
    prisma.progressUpdate.findMany({ where: { projectId: project.id }, orderBy: { createdAt: "asc" } }),
  ]);
  const backup = {
    schemaVersion: 1,
    exportedAt: new Date().toISOString(),
    project: {
      name: project.name, ownerName: project.ownerName, location: project.location,
      currency: project.currency, budget: project.budget.toString(),
      highValueThreshold: project.highValueThreshold.toString(), timeZone: project.timeZone,
    },
    phases: phases.map(p => ({
      id: p.id, name: p.name, order: p.order, budget: p.budget?.toString() ?? null,
      progress: p.progress.toString(), status: p.status, notes: p.notes, archived: Boolean(p.archivedAt),
    })),
    suppliers: suppliers.map(s => ({
      id: s.id, name: s.name, contact: s.contact, phone: s.phone, notes: s.notes, archived: Boolean(s.archivedAt),
    })),
    materials: materials.map(m => ({
      id: m.id, phaseId: m.phaseId, supplierId: m.supplierId, date: dateOnly(m.date),
      material: m.material, quantity: m.quantity.toString(), unit: m.unit, unitCost: m.unitCost.toString(),
      notes: m.notes, payments: m.payments.map(p => ({
        id: p.id, date: dateOnly(p.date), amount: p.amount.toString(), reference: p.reference,
        notes: p.notes, idempotencyKey: p.idempotencyKey,
      })),
    })),
    expenses: expenses.map(e => ({
      id: e.id, phaseId: e.phaseId, date: dateOnly(e.date), description: e.description,
      category: e.category, customCategory: e.customCategory, amount: e.amount.toString(),
      payee: e.payee, notes: e.notes, payments: e.payments.map(p => ({
        id: p.id, date: dateOnly(p.date), amount: p.amount.toString(), reference: p.reference,
        notes: p.notes, idempotencyKey: p.idempotencyKey,
      })),
    })),
    progressUpdates: progressUpdates.map(p => ({
      id: p.id, phaseId: p.phaseId, progress: p.progress.toString(), status: p.status, note: p.note,
      date: p.createdAt.toISOString(),
    })),
  };
  return new NextResponse(JSON.stringify(backup, null, 2), {
    headers: {
      "Content-Type": "application/json; charset=utf-8",
      "Content-Disposition": `attachment; filename="wilz-backup-${dateOnly(new Date())}.json"`,
      "Cache-Control": "no-store",
    },
  });
}

export async function POST(request: Request) {
  const owned = await projectForUser();
  if (!owned) return NextResponse.json({ error: "Authentication required." }, { status: 401 });
  const contentLength = Number(request.headers.get("content-length") ?? 0);
  if (contentLength > MAX_BACKUP_BYTES) return NextResponse.json({ error: "Backup exceeds the 10 MB limit." }, { status: 413 });
  const form = await request.formData();
  const file = form.get("file");
  if (!(file instanceof File)) return NextResponse.json({ error: "Choose a backup JSON file." }, { status: 400 });
  if (file.size > MAX_BACKUP_BYTES) return NextResponse.json({ error: "Backup exceeds the 10 MB limit." }, { status: 413 });
  let raw: unknown;
  try {
    raw = JSON.parse(await file.text());
  } catch {
    return NextResponse.json({ error: "Backup is not valid JSON." }, { status: 400 });
  }
  const checked = backupSchema.safeParse(raw);
  if (!checked.success) return NextResponse.json({ error: "Backup format or data is invalid." }, { status: 400 });
  const backup = checked.data;
  const phaseIds = new Set(backup.phases.map(p => p.id));
  const supplierIds = new Set(backup.suppliers.map(s => s.id));
  const phaseProgressIsValid = backup.phases.every(p => Number(p.progress) >= 0 && Number(p.progress) <= 100);
  const materialValuesAreValid = backup.materials.every(m => {
    const total = new Prisma.Decimal(m.quantity).mul(m.unitCost).toDecimalPlaces(2);
    const paid = m.payments.reduce((sum, p) => sum.add(p.amount), new Prisma.Decimal(0));
    return new Prisma.Decimal(m.quantity).gt(0) && new Prisma.Decimal(m.unitCost).gt(0) && paid.lte(total);
  });
  const expenseValuesAreValid = backup.expenses.every(e => {
    const paid = e.payments.reduce((sum, p) => sum.add(p.amount), new Prisma.Decimal(0));
    return new Prisma.Decimal(e.amount).gt(0) && paid.lte(e.amount);
  });
  if (
    backup.materials.some(m => !phaseIds.has(m.phaseId) || (m.supplierId && !supplierIds.has(m.supplierId))) ||
    backup.expenses.some(e => e.phaseId && !phaseIds.has(e.phaseId)) ||
    backup.progressUpdates.some(p => !phaseIds.has(p.phaseId)) ||
    !phaseProgressIsValid ||
    !materialValuesAreValid ||
    !expenseValuesAreValid
  ) return NextResponse.json({ error: "Backup contains invalid relationships or values." }, { status: 400 });

  const { project, userId } = owned;
  try {
    await prisma.$transaction(async tx => {
      const currentMaterials = await tx.materialDelivery.findMany({ where: { projectId: project.id }, select: { id: true } });
      const currentExpenses = await tx.expense.findMany({ where: { projectId: project.id }, select: { id: true } });
      await tx.materialPayment.deleteMany({ where: { deliveryId: { in: currentMaterials.map(m => m.id) } } });
      await tx.expensePayment.deleteMany({ where: { expenseId: { in: currentExpenses.map(e => e.id) } } });
      await tx.progressUpdate.deleteMany({ where: { projectId: project.id } });
      await tx.materialDelivery.deleteMany({ where: { projectId: project.id } });
      await tx.expense.deleteMany({ where: { projectId: project.id } });
      await tx.supplier.deleteMany({ where: { projectId: project.id } });
      await tx.constructionPhase.deleteMany({ where: { projectId: project.id } });
      await tx.project.update({
        where: { id: project.id },
        data: {
          name: backup.project.name, ownerName: backup.project.ownerName, location: backup.project.location,
          currency: backup.project.currency, budget: new Prisma.Decimal(backup.project.budget),
          highValueThreshold: new Prisma.Decimal(backup.project.highValueThreshold), timeZone: backup.project.timeZone,
        },
      });
      for (const phase of backup.phases) await tx.constructionPhase.create({ data: {
        id: phase.id, projectId: project.id, name: phase.name, order: phase.order,
        budget: phase.budget === null ? null : new Prisma.Decimal(phase.budget),
        progress: new Prisma.Decimal(phase.progress), status: phase.status, notes: phase.notes,
        archivedAt: phase.archived ? new Date() : null,
      } });
      for (const supplier of backup.suppliers) await tx.supplier.create({ data: {
        id: supplier.id, projectId: project.id, name: supplier.name, contact: supplier.contact,
        phone: supplier.phone, notes: supplier.notes, archivedAt: supplier.archived ? new Date() : null,
      } });
      for (const material of backup.materials) {
        await tx.materialDelivery.create({ data: {
          id: material.id, projectId: project.id, phaseId: material.phaseId, supplierId: material.supplierId,
          date: new Date(`${material.date}T12:00:00.000Z`), material: material.material,
          quantity: new Prisma.Decimal(material.quantity), unit: material.unit,
          unitCost: new Prisma.Decimal(material.unitCost), notes: material.notes,
        } });
        for (const payment of material.payments) await tx.materialPayment.create({ data: {
          id: payment.id, deliveryId: material.id, date: new Date(`${payment.date}T12:00:00.000Z`),
          amount: new Prisma.Decimal(payment.amount), reference: payment.reference, notes: payment.notes,
          idempotencyKey: payment.idempotencyKey,
        } });
      }
      for (const expense of backup.expenses) {
        await tx.expense.create({ data: {
          id: expense.id, projectId: project.id, phaseId: expense.phaseId,
          date: new Date(`${expense.date}T12:00:00.000Z`), description: expense.description,
          category: expense.category, customCategory: expense.customCategory,
          amount: new Prisma.Decimal(expense.amount), payee: expense.payee, notes: expense.notes,
        } });
        for (const payment of expense.payments) await tx.expensePayment.create({ data: {
          id: payment.id, expenseId: expense.id, date: new Date(`${payment.date}T12:00:00.000Z`),
          amount: new Prisma.Decimal(payment.amount), reference: payment.reference, notes: payment.notes,
          idempotencyKey: payment.idempotencyKey,
        } });
      }
      for (const update of backup.progressUpdates) await tx.progressUpdate.create({ data: {
        id: update.id, projectId: project.id, phaseId: update.phaseId,
        progress: new Prisma.Decimal(update.progress), status: update.status,
        note: update.note, updatedById: userId, createdAt: new Date(update.date),
      } });
      await tx.auditEvent.create({ data: { projectId: project.id, userId, action: "BACKUP_RESTORED", entity: "Project" } });
    });
  } catch {
    return NextResponse.json({ error: "Backup could not be restored. Your existing project data was kept." }, { status: 400 });
  }
  return NextResponse.json({ restored: true });
}
