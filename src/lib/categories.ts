/** Expense categories (matches the `ExpenseCategory` enum) with display labels. Shared by server and client code. */
export const expenseCategories = [
  ["LABOUR", "Labour"], ["TRANSPORT", "Transport"], ["EQUIPMENT_HIRE", "Equipment hire"], ["PROFESSIONAL_FEES", "Professional fees"],
  ["APPROVALS_PERMITS", "Approvals / permits"], ["WATER", "Water"], ["ELECTRICITY", "Electricity"], ["SECURITY", "Security"],
  ["FOOD_REFRESHMENTS", "Food / refreshments"], ["WASTE_DISPOSAL", "Waste disposal"], ["OTHER", "Other"],
] as const;

export function categoryLabel(value: string) {
  return expenseCategories.find(([v]) => v === value)?.[1] ?? value;
}
