import { describe, expect, it } from "vitest";
import { backupSchema } from "@/lib/backup-schema";

const valid = {
  schemaVersion: 1,
  exportedAt: "2026-01-01T12:00:00.000Z",
  project: { name: "Home", ownerName: null, location: null, currency: "KES", budget: "1000.00", highValueThreshold: "100000.00", timeZone: "Africa/Nairobi" },
  phases: [], suppliers: [], materials: [], expenses: [], progressUpdates: [],
};

describe("project backup schema", () => {
  it("accepts a supported backup payload", () => {
    expect(backupSchema.safeParse(valid).success).toBe(true);
  });

  it("rejects unsupported schema versions and invalid decimals", () => {
    expect(backupSchema.safeParse({ ...valid, schemaVersion: 2 }).success).toBe(false);
    expect(backupSchema.safeParse({ ...valid, project: { ...valid.project, budget: "NaN" } }).success).toBe(false);
  });
});
