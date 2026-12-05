import { BarChart3, Building2, ClipboardList, CreditCard, Hammer, LayoutDashboard, Settings2, Truck } from "lucide-react";

export type NavItem = { href: string; label: string; icon: React.ElementType };
export type NavGroup = { label: string; items: NavItem[] };

/** Single-owner app: every signed-in user owns their project, so all items are authorized. */
export const navGroups: NavGroup[] = [
  { label: "Dashboard", items: [{ href: "/", label: "Overview", icon: LayoutDashboard }] },
  { label: "Records", items: [
    { href: "/materials", label: "Materials", icon: Hammer },
    { href: "/expenses", label: "Expenses", icon: ClipboardList },
    { href: "/payments", label: "Payments", icon: CreditCard },
  ] },
  { label: "Project", items: [
    { href: "/phases", label: "Construction phases", icon: Building2 },
    { href: "/suppliers", label: "Suppliers", icon: Truck },
    { href: "/reports", label: "Reports", icon: BarChart3 },
  ] },
  { label: "Account", items: [{ href: "/settings", label: "Settings & backup", icon: Settings2 }] },
];

export function isActive(pathname: string, href: string) {
  return href === "/" ? pathname === "/" : pathname === href || pathname.startsWith(`${href}/`);
}
