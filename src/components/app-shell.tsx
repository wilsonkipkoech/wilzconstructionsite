import Link from "next/link";
import { getServerSession } from "next-auth";
import { redirect } from "next/navigation";
import { BarChart3, Building2, ClipboardList, CreditCard, Hammer, LayoutDashboard, Settings2, Truck } from "lucide-react";
import { authOptions } from "@/lib/auth";
import { prisma } from "@/lib/prisma";
import { SignOutButton } from "@/components/sign-out-button";

const links = [
  { href: "/", label: "Overview", icon: LayoutDashboard },
  { href: "/materials", label: "Materials", icon: Hammer },
  { href: "/expenses", label: "Expenses", icon: ClipboardList },
  { href: "/payments", label: "Payments", icon: CreditCard },
  { href: "/phases", label: "Construction phases", icon: Building2 },
  { href: "/suppliers", label: "Suppliers", icon: Truck },
  { href: "/reports", label: "Reports", icon: BarChart3 },
  { href: "/settings", label: "Settings & backup", icon: Settings2 },
];

export async function AppShell({ children, active }: { children: React.ReactNode; active: string }) {
  const session = await getServerSession(authOptions);
  if (!session?.user?.id) redirect("/login");
  const project = await prisma.project.findFirst({ where: { ownerId: session.user.id }, orderBy: { createdAt: "asc" } });
  return (
    <div className="min-h-screen md:flex">
      <aside className="hidden w-[248px] shrink-0 flex-col bg-[#202a31] px-4 py-6 text-white md:flex">
        <Link href="/" className="mb-8 flex items-center gap-3 px-2">
          <span className="grid h-10 w-10 place-items-center rounded-xl bg-[#e88735]"><Hammer size={21} /></span>
          <span><strong className="block text-lg">WILZ BUILD</strong><small className="text-slate-400">Site cost tracker</small></span>
        </Link>
        <p className="mb-2 px-3 text-xs font-bold uppercase tracking-widest text-slate-500">Workspace</p>
        <nav className="flex-1 space-y-1">
          {links.map(({ href, label, icon: Icon }) => (
            <Link key={href} href={href} aria-current={active === href ? "page" : undefined}
              className={`focus-ring flex min-h-11 items-center gap-3 rounded-lg px-3 text-sm ${active === href ? "bg-[#354149] font-semibold text-white" : "text-slate-300 hover:bg-[#2b363e]"}`}>
              <Icon size={18} aria-hidden="true" />{label}
            </Link>
          ))}
        </nav>
        <div className="mt-5 border-t border-slate-700 pt-4">
          <div className="px-3 pb-3 text-sm">
            <span className="block truncate font-semibold">{project?.name ?? "Your project"}</span>
            <span className="text-xs text-slate-400">{session.user.email}</span>
          </div>
          <SignOutButton />
        </div>
      </aside>
      <div className="min-w-0 flex-1">
        <header className="sticky top-0 z-10 flex min-h-[58px] items-center justify-between border-b border-[#e6e9e9] bg-white/95 px-4 backdrop-blur md:hidden">
          <Link href="/" className="flex items-center gap-2 font-bold"><span className="grid h-8 w-8 place-items-center rounded-lg bg-[#e88735] text-white"><Hammer size={18} /></span>WILZ BUILD</Link>
          <details className="relative">
            <summary className="focus-ring cursor-pointer list-none rounded-lg border px-3 py-2 text-sm">Menu</summary>
            <nav className="absolute right-0 top-12 z-20 w-64 rounded-xl border bg-white p-2 shadow-xl">
              {links.map(({ href, label, icon: Icon }) => <Link key={href} href={href} className="flex min-h-11 items-center gap-3 rounded-lg px-3 text-sm hover:bg-gray-100"><Icon size={17} />{label}</Link>)}
              <SignOutButton />
            </nav>
          </details>
        </header>
        <main className="mx-auto max-w-[1500px] px-4 py-6 sm:px-6 lg:px-9 lg:py-8">{children}</main>
      </div>
    </div>
  );
}
