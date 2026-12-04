import { ExpenseCategory, PhaseStatus, Prisma, PrismaClient } from "@prisma/client";
import bcrypt from "bcryptjs";

const prisma = new PrismaClient();
const phaseNames = [
  "Planning / Approvals", "Site Preparation", "Excavation", "Foundation",
  "Ground Floor / Slab", "Walling", "Ring Beam / Structural Works", "Roofing",
  "Plumbing", "Electrical", "Doors & Windows", "Plastering", "Flooring / Tiling",
  "Ceiling", "Painting", "Kitchen & Bathroom Fittings", "External Works / Drainage",
  "Final Finishing",
];
const date = (daysAgo: number) => {
  const value = new Date();
  value.setUTCDate(value.getUTCDate() - daysAgo);
  return new Date(Date.UTC(value.getUTCFullYear(), value.getUTCMonth(), value.getUTCDate(), 12));
};

async function main() {
  if (process.env.NODE_ENV === "production") throw new Error("The development seed is disabled in production.");
  const email = process.env.DEMO_EMAIL ?? "demo@wilz.local";
  const password = process.env.DEMO_PASSWORD ?? "ChangeMe123!";
  const passwordHash = await bcrypt.hash(password, 12);
  const user = await prisma.user.upsert({
    where: { email },
    update: {},
    create: { name: "Wilz Demo User", email, passwordHash },
  });
  const projectId = "wilz_demo_project";
  const existing = await prisma.project.findUnique({ where: { id: projectId } });
  if (existing) {
    console.log(`Demo project already exists for ${email}.`);
    return;
  }
  const project = await prisma.project.create({
    data: {
      id: projectId,
      ownerId: user.id,
      name: "Three-Bedroom Family Home",
      ownerName: "Demo Homeowner",
      location: "Nairobi County",
      currency: "KES",
      budget: new Prisma.Decimal("8500000.00"),
      highValueThreshold: new Prisma.Decimal("100000.00"),
      isDemo: true,
      phases: {
        create: phaseNames.map((name, order) => ({
          id: `wilz_phase_${order + 1}`,
          name,
          order,
          budget: order < 8 ? new Prisma.Decimal(order === 3 ? "1800000" : "750000") : null,
          status: order === 3 ? PhaseStatus.IN_PROGRESS : PhaseStatus.NOT_STARTED,
          progress: new Prisma.Decimal(order === 3 ? "45" : "0"),
        })),
      },
    },
  });
  const supplierA = await prisma.supplier.create({
    data: { id: "wilz_supplier_builders", projectId: project.id, name: "Demo Builders Supply", phone: "+254 700 000 000" },
  });
  const supplierB = await prisma.supplier.create({
    data: { id: "wilz_supplier_steel", projectId: project.id, name: "Sample Steel & Hardware" },
  });
  const cement = await prisma.materialDelivery.create({
    data: {
      id: "wilz_material_cement",
      projectId: project.id,
      phaseId: "wilz_phase_4",
      supplierId: supplierA.id,
      date: date(12),
      material: "Cement",
      quantity: new Prisma.Decimal("100"),
      unit: "Bags",
      unitCost: new Prisma.Decimal("850.00"),
    },
  });
  await prisma.materialPayment.create({
    data: { deliveryId: cement.id, date: date(10), amount: new Prisma.Decimal("45000.00"), idempotencyKey: "wilz_demo_cement_part" },
  });
  await prisma.materialDelivery.create({
    data: {
      id: "wilz_material_rebar",
      projectId: project.id,
      phaseId: "wilz_phase_4",
      supplierId: supplierB.id,
      date: date(8),
      material: "Reinforcement steel",
      quantity: new Prisma.Decimal("1.2"),
      unit: "Tonnes",
      unitCost: new Prisma.Decimal("145000.00"),
    },
  });
  const excavationExpense = await prisma.expense.create({
    data: {
      id: "wilz_expense_labour",
      projectId: project.id,
      phaseId: "wilz_phase_3",
      date: date(5),
      description: "Excavation labour",
      category: ExpenseCategory.LABOUR,
      amount: new Prisma.Decimal("48000.00"),
      payee: "Site crew",
    },
  });
  await prisma.expensePayment.createMany({
    data: [
      { expenseId: excavationExpense.id, date: date(4), amount: new Prisma.Decimal("20000.00"), idempotencyKey: "wilz_demo_labour_first" },
      { expenseId: excavationExpense.id, date: date(2), amount: new Prisma.Decimal("10000.00"), idempotencyKey: "wilz_demo_labour_second" },
    ],
  });
  await prisma.expense.create({
    data: {
      id: "wilz_expense_transport",
      projectId: project.id,
      phaseId: "wilz_phase_4",
      date: date(2),
      description: "Material delivery transport",
      category: ExpenseCategory.TRANSPORT,
      amount: new Prisma.Decimal("12500.00"),
    },
  });
  await prisma.progressUpdate.create({
    data: {
      projectId: project.id,
      phaseId: "wilz_phase_4",
      progress: new Prisma.Decimal("45"),
      status: PhaseStatus.IN_PROGRESS,
      note: "Foundation work underway.",
      updatedById: user.id,
    },
  });
  await prisma.auditEvent.create({
    data: { projectId: project.id, userId: user.id, action: "DEMO_DATA_SEEDED", entity: "Project" },
  });
  console.log(`Seeded development project. Sign in as ${email} / ${password}.`);
}

main()
  .catch(error => {
    console.error("Seed failed:", error instanceof Error ? error.message : "unknown error");
    process.exitCode = 1;
  })
  .finally(() => prisma.$disconnect());
