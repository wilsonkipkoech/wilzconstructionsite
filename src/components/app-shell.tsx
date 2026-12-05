import { getServerSession } from "next-auth";
import { redirect } from "next/navigation";
import { authOptions } from "@/lib/auth";
import { getOwnedProject } from "@/lib/project";
import { Sidebar } from "@/components/shell/sidebar";
import { MobileNav } from "@/components/shell/mobile-nav";
import { UserMenu } from "@/components/shell/user-menu";
import { ThemeToggle } from "@/components/ui/theme-toggle";

/** Authenticated application frame: sidebar, top bar, and a consistent content container. */
export async function AppShell({ children }: { children: React.ReactNode }) {
  const session = await getServerSession(authOptions);
  if (!session?.user?.id) redirect("/login");
  const project = await getOwnedProject();
  if (!project) redirect("/setup");
  const name = session.user.name || session.user.email || "Account";
  return <div className="min-h-screen lg:flex">
    <a href="#main" className="sr-only focus:not-sr-only focus:fixed focus:left-4 focus:top-4 focus:z-50 focus:rounded-lg focus:bg-surface focus:px-4 focus:py-2 focus:shadow-pop">Skip to content</a>
    <Sidebar />
    <div className="min-w-0 flex-1">
      <header className="sticky top-0 z-30 flex h-16 items-center gap-3 border-b border-line bg-surface/90 px-4 backdrop-blur sm:px-6 lg:px-8">
        <MobileNav projectName={project.name} />
        <div className="min-w-0 flex-1">
          <p className="truncate text-sm font-semibold text-ink">{project.name}</p>
          {project.location && <p className="hidden truncate text-xs text-muted sm:block">{project.location}</p>}
        </div>
        <ThemeToggle />
        <UserMenu name={name} email={session.user.email ?? ""} />
      </header>
      <main id="main" className="w-full px-4 py-6 sm:px-6 lg:px-8 lg:py-8">{children}</main>
    </div>
  </div>;
}
