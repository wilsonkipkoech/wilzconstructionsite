import { getServerSession } from "next-auth";
import { NextResponse } from "next/server";
import { authOptions } from "@/lib/auth";
import { prisma } from "@/lib/prisma";
import { materialTotal, phaseSpend, phaseVariance } from "@/lib/money";
import { toCsv } from "@/lib/csv";

export const dynamic = "force-dynamic";
export async function GET(_request: Request, { params }: { params: Promise<{ kind: string }> }) {
  const session = await getServerSession(authOptions);
  if (!session?.user?.id) return NextResponse.json({ error: "Authentication required." }, { status: 401 });
  const project = await prisma.project.findFirst({ where: { ownerId: session.user.id } });
  if (!project) return NextResponse.json({ error: "Project not found." }, { status: 404 });
  const { kind } = await params;
  const rows: (string | number)[][] = [];
  if (kind === "materials") {
    rows.push(["Date", "Material", "Phase", "Supplier", "Quantity", "Unit", "Unit cost", "Total"]);
    const data = await prisma.materialDelivery.findMany({ where: { projectId: project.id }, include: { phase: true, supplier: true }, orderBy: { date: "asc" } });
    data.forEach(m => rows.push([m.date.toISOString().slice(0,10), m.material, m.phase.name, m.supplier?.name ?? "", m.quantity.toString(), m.unit, m.unitCost.toFixed(2), materialTotal(m.quantity,m.unitCost).toFixed(2)]));
  } else if (kind === "expenses") {
    rows.push(["Date", "Description", "Category", "Phase", "Payee", "Amount"]);
    const data = await prisma.expense.findMany({ where: { projectId: project.id }, include: { phase: true }, orderBy: { date: "asc" } });
    data.forEach(e => rows.push([e.date.toISOString().slice(0,10), e.description, e.customCategory ?? e.category, e.phase?.name ?? "", e.payee ?? "", e.amount.toFixed(2)]));
  } else if (kind === "costs") {
    rows.push(["Date", "Type", "Description", "Phase", "Amount"]);
    const [materials, expenses] = await Promise.all([
      prisma.materialDelivery.findMany({ where: { projectId: project.id }, include: { phase: true } }),
      prisma.expense.findMany({ where: { projectId: project.id }, include: { phase: true } }),
    ]);
    materials.forEach(m => rows.push([m.date.toISOString().slice(0,10), "Material", m.material, m.phase.name, materialTotal(m.quantity,m.unitCost).toFixed(2)]));
    expenses.forEach(e => rows.push([e.date.toISOString().slice(0,10), "Expense", e.description, e.phase?.name ?? "", e.amount.toFixed(2)]));
  } else if (kind === "payments") {
    rows.push(["Date", "Type", "Description", "Reference", "Amount"]);
    const [materials, expenses] = await Promise.all([
      prisma.materialPayment.findMany({ where: { delivery: { projectId: project.id } }, include: { delivery: true } }),
      prisma.expensePayment.findMany({ where: { expense: { projectId: project.id } }, include: { expense: true } }),
    ]);
    materials.forEach(p => rows.push([p.date.toISOString().slice(0,10), "Material", p.delivery.material, p.reference ?? "", p.amount.toFixed(2)]));
    expenses.forEach(p => rows.push([p.date.toISOString().slice(0,10), "Expense", p.expense.description, p.reference ?? "", p.amount.toFixed(2)]));
  } else if (kind === "phase-variance") {
    rows.push(["Phase", "Budget", "Spent", "Variance"]);
    const [phases, materials, expenses] = await Promise.all([
      prisma.constructionPhase.findMany({ where: { projectId: project.id, archivedAt: null }, orderBy: { order: "asc" } }),
      prisma.materialDelivery.findMany({ where: { projectId: project.id } }),
      prisma.expense.findMany({ where: { projectId: project.id } }),
    ]);
    phases.forEach(phase => {
      const spent = phaseSpend(materials.filter(m => m.phaseId === phase.id).map(m => materialTotal(m.quantity,m.unitCost)), expenses.filter(e => e.phaseId === phase.id).map(e => e.amount));
      rows.push([phase.name, phase.budget?.toFixed(2) ?? "", spent.toFixed(2), phase.budget ? phaseVariance(phase.budget, spent).toFixed(2) : ""]);
    });
  } else return NextResponse.json({ error: "Unknown export." }, { status: 404 });
  const content = toCsv(rows);
  return new NextResponse(content, {
    headers: {
      "Content-Type": "text/csv; charset=utf-8",
      "Content-Disposition": `attachment; filename="wilz-${kind}.csv"`,
      "Cache-Control": "no-store",
    },
  });
}
