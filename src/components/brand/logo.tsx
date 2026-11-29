import { cn } from "@/lib/utils";

/** Marca: hoja geométrica inscrita en un cuadrado redondeado. */
export function LogoMark({ className }: { className?: string }) {
  return (
    <svg viewBox="0 0 24 24" className={cn("size-6", className)} aria-hidden>
      <rect width="24" height="24" rx="6" fill="#141417" />
      <path d="M7 17c0-5.5 3.6-9.4 10-10-.4 6.4-4.3 10-10 10Z" fill="#6ea482" />
      <path d="M7 17l5.5-5.5" stroke="#141417" strokeWidth="1.4" strokeLinecap="round" />
    </svg>
  );
}

export function Logo({ className, subtitle }: { className?: string; subtitle?: string }) {
  return (
    <span className={cn("inline-flex items-center gap-2", className)}>
      <LogoMark />
      <span className="flex flex-col leading-none">
        <span className="text-[14px] font-semibold tracking-[-0.02em] text-ink">NutriLife</span>
        {subtitle && <span className="mt-0.5 max-w-36 truncate text-[11px] text-ink-muted">{subtitle}</span>}
      </span>
    </span>
  );
}
