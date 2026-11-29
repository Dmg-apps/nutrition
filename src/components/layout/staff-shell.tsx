"use client";

import { LogOut, Menu, X } from "lucide-react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { useState } from "react";
import { signOut } from "@/app/actions/auth";
import { Logo } from "@/components/brand/logo";
import { cn, initials } from "@/lib/utils";
import { STAFF_NAV } from "./nav-items";

function NavLinks({ onNavigate }: { onNavigate?: () => void }) {
  const pathname = usePathname();
  return (
    <nav aria-label="Navegación principal" className="flex flex-col gap-0.5">
      {STAFF_NAV.map(({ href, label, icon: Icon }) => {
        const active = pathname === href || pathname.startsWith(`${href}/`);
        return (
          <Link
            key={href}
            href={href}
            onClick={onNavigate}
            aria-current={active ? "page" : undefined}
            className={cn(
              "flex items-center gap-3 rounded-lg px-3 py-2 text-sm font-medium transition-colors",
              active ? "bg-sage-100 text-sage-900" : "text-ink-soft hover:bg-sand-100 hover:text-ink",
            )}
          >
            <Icon className={cn("size-[18px]", active ? "text-sage-700" : "text-ink-muted")} aria-hidden />
            {label}
          </Link>
        );
      })}
    </nav>
  );
}

function UserBox({ name }: { name: string }) {
  const [first, ...rest] = name.split(" ");
  return (
    <div className="flex items-center gap-3 border-t border-sand-200 pt-4">
      <span className="flex size-9 items-center justify-center rounded-full bg-sage-200 text-sm font-semibold text-sage-900">
        {initials(first ?? "", rest.join(" "))}
      </span>
      <div className="min-w-0 flex-1">
        <p className="truncate text-sm font-medium">{name}</p>
        <p className="text-xs text-ink-muted">Nutricionista</p>
      </div>
      <form action={signOut}>
        <button
          type="submit"
          className="rounded-md p-2 text-ink-muted hover:bg-sand-100 hover:text-ink"
          aria-label="Cerrar sesión"
          title="Cerrar sesión"
        >
          <LogOut className="size-4" />
        </button>
      </form>
    </div>
  );
}

export function StaffShell({ userName, children }: { userName: string; children: React.ReactNode }) {
  // El menú móvil se cierra al navegar mediante `onNavigate` de cada enlace.
  const [open, setOpen] = useState(false);

  return (
    <div className="min-h-dvh lg:grid lg:grid-cols-[260px_1fr]">
      {/* Escritorio */}
      <aside className="sticky top-0 hidden h-dvh flex-col gap-6 border-r border-sand-200 bg-white/70 px-4 py-6 lg:flex">
        <Link href="/dashboard" className="px-2">
          <Logo />
        </Link>
        <div className="flex-1 overflow-y-auto">
          <NavLinks />
        </div>
        <UserBox name={userName} />
      </aside>

      {/* Móvil / tablet */}
      <header className="sticky top-0 z-40 flex items-center justify-between border-b border-sand-200 bg-cream/90 px-4 py-3 backdrop-blur lg:hidden">
        <Link href="/dashboard">
          <Logo />
        </Link>
        <button
          type="button"
          onClick={() => setOpen(true)}
          className="rounded-md p-2 text-ink-soft hover:bg-sand-100"
          aria-label="Abrir menú"
          aria-expanded={open}
        >
          <Menu className="size-5" />
        </button>
      </header>
      {open && (
        <div className="fixed inset-0 z-50 lg:hidden" role="dialog" aria-modal="true" aria-label="Menú">
          <button className="absolute inset-0 bg-ink/30" aria-label="Cerrar menú" onClick={() => setOpen(false)} />
          <div className="absolute inset-y-0 left-0 flex w-72 max-w-[85%] flex-col gap-6 bg-white px-4 py-5 shadow-xl">
            <div className="flex items-center justify-between px-2">
              <Logo />
              <button onClick={() => setOpen(false)} className="rounded-md p-2 hover:bg-sand-100" aria-label="Cerrar menú">
                <X className="size-5" />
              </button>
            </div>
            <div className="flex-1 overflow-y-auto">
              <NavLinks onNavigate={() => setOpen(false)} />
            </div>
            <UserBox name={userName} />
          </div>
        </div>
      )}

      <main className="min-w-0 px-4 py-6 sm:px-6 lg:px-10 lg:py-8">
        <div className="mx-auto max-w-6xl">{children}</div>
      </main>
    </div>
  );
}
