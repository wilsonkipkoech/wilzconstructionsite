import { Prisma } from "@prisma/client";

export type DecimalInput = Prisma.Decimal | string | number;

export function materialTotal(quantity: DecimalInput, unitCost: DecimalInput): Prisma.Decimal {
  return new Prisma.Decimal(quantity).mul(new Prisma.Decimal(unitCost)).toDecimalPlaces(2);
}

export function sumMoney(values: DecimalInput[]): Prisma.Decimal {
  return values.reduce<Prisma.Decimal>(
    (total, value) => total.add(new Prisma.Decimal(value)),
    new Prisma.Decimal(0),
  );
}

export function projectSpend(materialCosts: DecimalInput[], expenses: DecimalInput[]) {
  return sumMoney([...materialCosts, ...expenses]);
}

export function phaseSpend(materialCosts: DecimalInput[], expenses: DecimalInput[]) {
  return projectSpend(materialCosts, expenses);
}

export function phaseVariance(budget: DecimalInput, spend: DecimalInput) {
  return new Prisma.Decimal(budget).sub(new Prisma.Decimal(spend)).toDecimalPlaces(2);
}

export function remainingBudget(budget: DecimalInput, spend: DecimalInput) {
  return phaseVariance(budget, spend);
}

export function outstanding(cost: DecimalInput, paid: DecimalInput): Prisma.Decimal {
  return new Prisma.Decimal(cost).sub(new Prisma.Decimal(paid)).toDecimalPlaces(2);
}

export function paymentStatus(cost: DecimalInput, paid: DecimalInput) {
  const remaining = outstanding(cost, paid);
  if (remaining.lte(0)) return "PAID";
  if (new Prisma.Decimal(paid).gt(0)) return "PARTIALLY_PAID";
  return "UNPAID";
}

export function budgetUsed(spend: DecimalInput, budget: DecimalInput): Prisma.Decimal | null {
  const total = new Prisma.Decimal(budget);
  return total.lte(0) ? null : new Prisma.Decimal(spend).div(total).mul(100).toDecimalPlaces(1);
}

export function isHighValue(amount: DecimalInput, threshold: DecimalInput) {
  return new Prisma.Decimal(amount).gte(new Prisma.Decimal(threshold));
}

export function formatMoney(value: DecimalInput, currency = "KES") {
  const fixed = new Prisma.Decimal(value).toDecimalPlaces(2).toFixed(2);
  const negative = fixed.startsWith("-");
  const [whole, fraction] = (negative ? fixed.slice(1) : fixed).split(".");
  const groupedWhole = new Intl.NumberFormat("en-KE", { maximumFractionDigits: 0 }).format(BigInt(whole));
  const parts = new Intl.NumberFormat("en-KE", {
    style: "currency",
    currency,
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  }).formatToParts(0n);
  const formatted = parts.map(part => {
    if (part.type === "integer") return groupedWhole;
    if (part.type === "fraction") return fraction;
    return part.value;
  }).join("");
  return negative && new Prisma.Decimal(value).abs().gt(0) ? `-${formatted}` : formatted;
}
