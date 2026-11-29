"use client";

import { ChevronRight, LogOut, Menu, Search, X } from "lucide-react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { useState } from "react";
import { signOut } from "@/app/actions/auth";
import { Logo } from "@/components/brand/logo";
import { cn, initials } from "@/lib/utils";
import { CommandPaletteProvider, usePalette } from "./command-palette";
import { breadcrumbsFor, NAV_GROUPS, SETTINGS_ITEM, type NavItem } from "./nav-items";

function NavLink({ item, onNavigate }: { item: NavItem; onNavigate?: () => void }) {
  const pathname = usePathname();
  const active = pathname === item.href || pathname.startsWith(`${item.href}/`);
  const Icon = item.icon;
  return (
    <Link
      href={item.href}
      onClick={onNavigate}
      aria-current={active ? "page" : undefined}
      className={cn(
        "group flex h-8 items-center gap-2.5 rounded-md px-2 text-[13px] transition-colors",
        active ? "bg-white font-medium text-ink shadow-[0_0_0_1px_var(--color-sand-200)]" : "text-ink-soft hover:bg-sand-100 hover:text-ink",
      )}
    >
      <Icon className={cn("size-4 shrink-0", active ? "text-sage-600" : "text-ink-faint group-hover:text-ink-muted")} aria-hidden />
      <span className="flex-1 truncate">{item.label}</span>
      {item.soon && <span className="text-[10px] font-medium text-ink-faint">Pronto</span>}
    </Link>
  );
}

function SearchButton({ onClick }: { onClick?: () => void }) {
  const { open } = usePalette();
  return (
    <button
      type="button"
      onClick={() => {
        onClick?.();
        open();
      }}
      className="flex h-8 w-full items-center gap-2 rounded-md border border-sand-200 bg-white px-2 text-[13px] text-ink-faint transition-colors hover:border-sand-300 hover:text-ink-muted"
    >
      <Search className="size-3.5" aria-hidden />
      <span className="flex-1 text-left">Buscar…</span>
      <kbd className="kbd">⌘K</kbd>
    </button>
  );
}

function SidebarContent({ userName, clinicName, onNavigate }: { userName: string; clinicName: string; onNavigate?: () => void }) {
  const [first, ...rest] = userName.split(" ");
  return (
    <div className="flex h-full flex-col">
      <div className="px-3 pb-3 pt-4">
        <Link href="/dashboard" onClick={onNavigate} className="mb-4 flex px-1">
          <Logo subtitle={clinicName} />
        </Link>
        <SearchButton onClick={onNavigate} />
      </div>
      <nav aria-label="Navegación principal" className="flex-1 overflow-y-auto px-3 pb-3">
        {NAV_GROUPS.map((group) => (
          <div key={group.label} className="mt-4 first:mt-1">
            <p className="mb-1 px-2 text-[11px] font-medium text-ink-faint">{group.label}</p>
            <div className="grid gap-px">
              {group.items.map((item) => (
                <NavLink key={item.href} item={item} onNavigate={onNavigate} />
              ))}
            </div>
          </div>
        ))}
      </nav>
      <div className="border-t border-sand-200 p-3">
        <NavLink item={SETTINGS_ITEM} onNavigate={onNavigate} />
        <div className="mt-2 flex items-center gap-2.5 px-2">
          <span className="flex size-6 items-center justify-center rounded-full bg-sage-100 text-[10px] font-semibold text-sage-800">
            {initials(first ?? "", rest.join(" "))}
          </span>
          <p className="min-w-0 flex-1 truncate text-[13px] text-ink-soft">{userName}</p>
          <form action={signOut}>
            <button
              type="submit"
              className="rounded p-1 text-ink-faint transition-colors hover:bg-sand-100 hover:text-ink"
              aria-label="Cerrar sesión"
              title="Cerrar sesión"
            >
              <LogOut className="size-3.5" />
            </button>
          </form>
        </div>
      </div>
    </div>
  );
}

function Breadcrumbs() {
  const pathname = usePathname();
  const crumbs = breadcrumbsFor(pathname);
  return (
    <nav aria-label="Ruta" className="min-w-0">
      <ol className="flex items-center gap-1 text-[13px]">
        {crumbs.map((c, i) => (
          <li key={c.href} className="flex min-w-0 items-center gap-1">
            {i > 0 && <ChevronRight className="size-3.5 shrink-0 text-ink-faint" aria-hidden />}
            {i === crumbs.length - 1 ? (
              <span className="truncate font-medium text-ink" aria-current="page">
                {c.label}
              </span>
            ) : (
              <Link href={c.href} className="truncate text-ink-muted hover:text-ink">
                {c.label}
              </Link>
            )}
          </li>
        ))}
      </ol>
    </nav>
  );
}

export function StaffShell({
  userName,
  clinicName,
  children,
}: {
  userName: string;
  clinicName: string;
  children: React.ReactNode;
}) {
  // El menú móvil se cierra al navegar mediante `onNavigate` de cada enlace.
  const [open, setOpen] = useState(false);

  return (
    <CommandPaletteProvider>
      <div className="min-h-dvh bg-sand-50 lg:grid lg:grid-cols-[232px_1fr]">
        <aside className="sticky top-0 hidden h-dvh border-r border-sand-200 bg-sand-50 lg:block">
          <SidebarContent userName={userName} clinicName={clinicName} />
        </aside>

        {open && (
          <div className="fixed inset-0 z-50 lg:hidden" role="dialog" aria-modal="true" aria-label="Menú">
            <button className="absolute inset-0 bg-ink/20" aria-label="Cerrar menú" onClick={() => setOpen(false)} />
            <div className="absolute inset-y-0 left-0 w-64 max-w-[85%] border-r border-sand-200 bg-sand-50 shadow-[var(--shadow-pop)]">
              <button
                onClick={() => setOpen(false)}
                className="absolute right-2 top-3 rounded p-1.5 text-ink-muted hover:bg-sand-100"
                aria-label="Cerrar menú"
              >
                <X className="size-4" />
              </button>
              <SidebarContent userName={userName} clinicName={clinicName} onNavigate={() => setOpen(false)} />
            </div>
          </div>
        )}

        <div className="flex min-w-0 flex-col bg-white lg:my-2 lg:mr-2 lg:rounded-xl lg:border lg:border-sand-200">
          <header className="sticky top-0 z-30 flex h-12 shrink-0 items-center gap-3 border-b border-sand-200 bg-white/90 px-4 backdrop-blur lg:rounded-t-xl lg:px-6">
            <button
              type="button"
              onClick={() => setOpen(true)}
              className="-ml-1 rounded p-1.5 text-ink-muted hover:bg-sand-100 lg:hidden"
              aria-label="Abrir menú"
              aria-expanded={open}
            >
              <Menu className="size-4" />
            </button>
            <Breadcrumbs />
          </header>
          <main className="min-w-0 flex-1 px-4 py-6 sm:px-6 lg:px-8 lg:py-8">
            <div className="mx-auto max-w-[1120px]">{children}</div>
          </main>
        </div>
      </div>
    </CommandPaletteProvider>
  );
}
