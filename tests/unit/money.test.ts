import { describe, expect, it } from "vitest";
import { budgetUsed, formatMoney, isHighValue, materialTotal, outstanding, paymentStatus, phaseSpend, phaseVariance, projectSpend, sumMoney } from "@/lib/money";
import { toCsv } from "@/lib/csv";

describe("construction cost calculations", () => {
  it("calculates material totals and rounds to currency precision", () => {
    expect(materialTotal("2.3456", "10.10").toFixed(2)).toBe("23.69");
  });

  it("keeps incurred cost separate from its payments", () => {
    const total = materialTotal("1", "100000");
    const paid = outstanding("100000", "50000");
    expect(total.toFixed(2)).toBe("100000.00");
    expect(paid.toFixed(2)).toBe("50000.00");
    expect(outstanding(total, "100000").toFixed(2)).toBe("0.00");
  });

  it("regresses against payment double-counting: 100,000 cost plus two 50,000 payments is still 100,000 spend", () => {
    const spend = projectSpend([materialTotal("1", "100000")], []);
    const paid = sumMoney(["50000", "50000"]);
    expect(spend.toFixed(2)).toBe("100000.00");
    expect(paid.toFixed(2)).toBe("100000.00");
    expect(outstanding(spend, paid).toFixed(2)).toBe("0.00");
  });

  it("derives phase spend and budget variance from source costs", () => {
    const spend = phaseSpend([materialTotal("2", "100")], ["25.50"]);
    expect(spend.toFixed(2)).toBe("225.50");
    expect(phaseVariance("200", spend).toFixed(2)).toBe("-25.50");
  });

  it("derives payment status from amounts", () => {
    expect(paymentStatus("200", "0")).toBe("UNPAID");
    expect(paymentStatus("200", "50")).toBe("PARTIALLY_PAID");
    expect(paymentStatus("200", "200")).toBe("PAID");
  });

  it("represents a missing or zero budget explicitly", () => {
    expect(budgetUsed("1", "0")).toBeNull();
    expect(budgetUsed("250", "1000")?.toFixed(1)).toBe("25.0");
  });

  it("checks a high-value threshold inclusively", () => {
    expect(isHighValue("100000", "100000")).toBe(true);
    expect(isHighValue("99999.99", "100000")).toBe(false);
  });

  it("formats large amounts without converting the amount to floating point", () => {
    expect(formatMoney("12345678901234567.89", "KES")).toContain("12,345,678,901,234,567.89");
  });

  it("escapes CSV fields and prevents spreadsheet formula execution", () => {
    expect(toCsv([["=1+1", 'a,"b"']])).toBe('\uFEFF"\'=1+1","a,""b"""');
    expect(toCsv([["-123.45"]])).toBe("\uFEFF-123.45");
  });
});
