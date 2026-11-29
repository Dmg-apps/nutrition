import { LogOut } from "lucide-react";
import Link from "next/link";
import { signOut } from "@/app/actions/auth";
import { Logo } from "@/components/brand/logo";
import { PortalNav } from "@/components/layout/portal-nav";
import { requirePatient } from "@/lib/auth";

export default async function PortalLayout({ children }: { children: React.ReactNode }) {
  const user = await requirePatient();
  return (
    <div className="min-h-dvh bg-sand-50">
      <header className="sticky top-0 z-40 border-b border-sand-200 bg-white/90 backdrop-blur">
        <div className="mx-auto flex h-12 max-w-4xl items-center justify-between px-4">
          <Link href="/portal">
            <Logo />
          </Link>
          <div className="flex items-center gap-2 text-sm">
            <span className="hidden text-[13px] text-ink-muted sm:inline">{user.fullName}</span>
            <form action={signOut}>
              <button
                type="submit"
                className="flex items-center gap-1.5 rounded-md px-2 py-1 text-[13px] text-ink-muted hover:bg-sand-100 hover:text-ink"
                aria-label="Cerrar sesión"
              >
                <LogOut className="size-4" /> <span className="hidden sm:inline">Salir</span>
              </button>
            </form>
          </div>
        </div>
        <div className="mx-auto max-w-4xl px-4">
          <PortalNav />
        </div>
      </header>
      <main className="mx-auto max-w-4xl px-4 py-6 sm:py-8">{children}</main>
    </div>
  );
}
