import { z } from "zod";

const positiveDecimal = z.string().trim().regex(/^\d{1,15}(\.\d{1,4})?$/, "Enter a valid positive number.")
  .refine((value) => Number(value) > 0, "Must be greater than zero.");
const nonNegativeDecimal = z.string().trim().regex(/^\d{1,17}(\.\d{1,2})?$/, "Enter a valid amount.");
const validDate = z.string().regex(/^\d{4}-\d{2}-\d{2}$/, "Enter a valid date.")
  .refine((value) => {
    const parsed = new Date(`${value}T00:00:00.000Z`);
    return !Number.isNaN(parsed.getTime()) && parsed.toISOString().slice(0, 10) === value;
  }, "Enter a valid date.");

export const materialSchema = z.object({
  date: validDate,
  phaseId: z.string().min(1, "Select a phase."),
  material: z.string().trim().min(1, "Material is required.").max(160),
  quantity: positiveDecimal,
  unit: z.string().trim().min(1, "Unit is required.").max(40),
  unitCost: nonNegativeDecimal.refine((value) => Number(value) > 0, "Unit cost must be greater than zero."),
  supplierId: z.string().optional(),
  notes: z.string().max(2000).optional(),
  /** PAID records a payment for the full total when the material is saved. */
  paymentStatus: z.enum(["PAID", "UNPAID"], { message: "Choose Paid or Unpaid." }).default("UNPAID"),
});

export const expenseSchema = z.object({
  date: validDate,
  phaseId: z.string().optional(),
  description: z.string().trim().min(1, "Description is required.").max(190),
  category: z.enum(["LABOUR", "TRANSPORT", "EQUIPMENT_HIRE", "PROFESSIONAL_FEES", "APPROVALS_PERMITS", "WATER", "ELECTRICITY", "SECURITY", "FOOD_REFRESHMENTS", "WASTE_DISPOSAL", "OTHER"]),
  customCategory: z.string().max(100).optional(),
  amount: nonNegativeDecimal.refine((value) => Number(value) > 0, "Cost must be greater than zero."),
  payee: z.string().max(160).optional(),
  notes: z.string().max(2000).optional(),
});

export const paymentSchema = z.object({
  type: z.enum(["material", "expense"]),
  targetId: z.string().min(1),
  date: validDate,
  amount: nonNegativeDecimal.refine((value) => Number(value) > 0, "Payment must be greater than zero."),
  reference: z.string().max(120).optional(),
});

/** Editable fields of an existing payment (its target can't change). */
export const paymentEditSchema = paymentSchema.pick({ date: true, amount: true, reference: true });

export const phaseProgressSchema = z.object({
  phaseId: z.string().min(1),
  progress: z.coerce.number().min(0).max(100, "Progress must be between 0% and 100%."),
  status: z.enum(["NOT_STARTED", "IN_PROGRESS", "COMPLETED", "ON_HOLD"]),
  note: z.string().max(500).optional(),
});

export const projectSettingsSchema = z.object({
  name: z.string().trim().min(1).max(160),
  budget: nonNegativeDecimal,
  highValueThreshold: nonNegativeDecimal,
  currency: z.enum(["KES", "USD", "UGX", "TZS", "GBP", "EUR"]),
});

export const supplierSchema = z.object({
  name: z.string().trim().min(1, "Supplier name is required.").max(160),
  contact: z.string().max(120).optional(),
  phone: z.string().max(40).optional(),
  notes: z.string().max(2000).optional(),
});

export type FieldErrors = Record<string, string>;

/** First message per top-level field, for showing server validation errors beside the right input. */
export function toFieldErrors(error: { issues: { path: PropertyKey[]; message: string }[] }): FieldErrors {
  const result: FieldErrors = {};
  for (const issue of error.issues) {
    const key = issue.path[0];
    if (typeof key === "string" && !result[key]) result[key] = issue.message;
  }
  return result;
}
