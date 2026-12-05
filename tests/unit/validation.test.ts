import { describe, expect, it } from "vitest";
import { expenseSchema, materialSchema, toFieldErrors } from "@/lib/validation";

const validMaterial = { date: "2026-12-01", phaseId: "p1", material: "Cement", quantity: "10", unit: "Bags", unitCost: "750", supplierId: "", notes: "" };

describe("material capture", () => {
  it("accepts a material without any initial payment field", () => {
    expect(materialSchema.safeParse(validMaterial).success).toBe(true);
  });
  it("defaults payment status to UNPAID and rejects unknown values", () => {
    const parsed = materialSchema.safeParse(validMaterial);
    expect(parsed.success && parsed.data.paymentStatus).toBe("UNPAID");
    expect(materialSchema.safeParse({ ...validMaterial, paymentStatus: "PAID" }).success).toBe(true);
    expect(materialSchema.safeParse({ ...validMaterial, paymentStatus: "MAYBE" }).success).toBe(false);
  });
  it("maps invalid fields to per-field messages", () => {
    const result = materialSchema.safeParse({ ...validMaterial, material: " ", quantity: "0", date: "2026-02-30" });
    expect(result.success).toBe(false);
    if (result.success) return;
    const errors = toFieldErrors(result.error);
    expect(Object.keys(errors).sort()).toEqual(["date", "material", "quantity"]);
    expect(errors.material).toBe("Material is required.");
  });
});

describe("expense capture", () => {
  it("records a cost without an initial amount paid", () => {
    const result = expenseSchema.safeParse({ date: "2026-12-01", description: "Masons", category: "LABOUR", amount: "12000" });
    expect(result.success).toBe(true);
  });
  it("rejects a zero cost with a field message", () => {
    const result = expenseSchema.safeParse({ date: "2026-12-01", description: "Masons", category: "LABOUR", amount: "0" });
    expect(result.success).toBe(false);
    if (!result.success) expect(toFieldErrors(result.error).amount).toBe("Cost must be greater than zero.");
  });
});
