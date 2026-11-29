"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { cn } from "@/lib/utils";

const ITEMS = [
  { href: "/portal", label: "Inicio" },
  { href: "/portal/plan", label: "Mi plan" },
  { href: "/portal/perfil", label: "Mi perfil" },
];

export function PortalNav() {
  const pathname = usePathname();
  return (
    <nav aria-label="Portal" className="flex gap-4">
      {ITEMS.map((i) => {
        const active = pathname === i.href;
        return (
          <Link
            key={i.href}
            href={i.href}
            aria-current={active ? "page" : undefined}
            className={cn("-mb-px border-b-2 py-2.5 text-[13px] font-medium", active ? "border-ink text-ink" : "border-transparent text-ink-muted hover:text-ink")}
          >
            {i.label}
          </Link>
        );
      })}
    </nav>
  );
}
