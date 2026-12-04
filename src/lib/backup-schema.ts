import { z } from "zod";

const id = z.string().min(1).max(30);
const money = z.string().regex(/^\d{1,17}(\.\d{1,2})?$/);
const quantity = z.string().regex(/^\d{1,15}(\.\d{1,4})?$/);
const progress = z.string().regex(/^\d{1,3}(\.\d{1,2})?$/);
const date = z.string().regex(/^\d{4}-\d{2}-\d{2}$/).refine(value => {
  const parsed = new Date(`${value}T00:00:00.000Z`);
  return !Number.isNaN(parsed.getTime()) && parsed.toISOString().slice(0, 10) === value;
});
const payment = z.object({
  id: id,
  date,
  amount: money,
  reference: z.string().max(120).nullable(),
  notes: z.string().max(500).nullable(),
  idempotencyKey: z.string().min(1).max(100),
});

export const backupSchema = z.object({
  schemaVersion: z.literal(1),
  exportedAt: z.string().datetime(),
  project: z.object({
    name: z.string().min(1).max(160),
    ownerName: z.string().max(120).nullable(),
    location: z.string().max(190).nullable(),
    currency: z.enum(["KES", "USD", "UGX", "TZS", "GBP", "EUR"]),
    budget: money,
    highValueThreshold: money,
    timeZone: z.string().max(60),
  }),
  phases: z.array(z.object({
    id,
    name: z.string().min(1).max(120),
    order: z.number().int().nonnegative(),
    budget: money.nullable(),
    progress,
    status: z.enum(["NOT_STARTED", "IN_PROGRESS", "COMPLETED", "ON_HOLD"]),
    notes: z.string().nullable(),
    archived: z.boolean(),
  })).max(100),
  suppliers: z.array(z.object({
    id,
    name: z.string().min(1).max(160),
    contact: z.string().max(120).nullable(),
    phone: z.string().max(40).nullable(),
    notes: z.string().nullable(),
    archived: z.boolean(),
  })).max(5000),
  materials: z.array(z.object({
    id,
    phaseId: id,
    supplierId: id.nullable(),
    date,
    material: z.string().min(1).max(160),
    quantity,
    unit: z.string().min(1).max(40),
    unitCost: money,
    notes: z.string().nullable(),
    payments: z.array(payment).max(10000),
  })).max(10000),
  expenses: z.array(z.object({
    id,
    phaseId: id.nullable(),
    date,
    description: z.string().min(1).max(190),
    category: z.enum(["LABOUR", "TRANSPORT", "EQUIPMENT_HIRE", "PROFESSIONAL_FEES", "APPROVALS_PERMITS", "WATER", "ELECTRICITY", "SECURITY", "FOOD_REFRESHMENTS", "WASTE_DISPOSAL", "OTHER"]),
    customCategory: z.string().max(100).nullable(),
    amount: money,
    payee: z.string().max(160).nullable(),
    notes: z.string().nullable(),
    payments: z.array(payment).max(10000),
  })).max(10000),
  progressUpdates: z.array(z.object({
    id,
    phaseId: id,
    progress,
    status: z.enum(["NOT_STARTED", "IN_PROGRESS", "COMPLETED", "ON_HOLD"]),
    note: z.string().max(500).nullable(),
    date: z.string().datetime(),
  })).max(50000),
});
