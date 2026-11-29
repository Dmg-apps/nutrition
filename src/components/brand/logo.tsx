import { cn } from "@/lib/utils";

/** Marca NutriLife: medio aguacate geométrico sobre fondo tinta. */
export function LogoMark({ className }: { className?: string }) {
  return (
    <svg viewBox="0 0 24 24" className={cn("size-6", className)} aria-hidden>
      <rect width="24" height="24" rx="6" fill="#141417" />
      {/* piel */}
      <path d="M12 3.6c2.1 0 3.4 1.9 3.9 4.1.3 1.2.9 2.1 1.6 3.2.7 1.1 1.2 2.3 1.2 3.6 0 3.6-3 6.1-6.7 6.1S5.3 18.1 5.3 14.5c0-1.3.5-2.5 1.2-3.6.7-1.1 1.3-2 1.6-3.2.5-2.2 1.8-4.1 3.9-4.1Z" fill="#4a8763" />
      {/* pulpa */}
      <path d="M12 5.3c1.3 0 2.2 1.3 2.6 3 .3 1.4 1 2.5 1.7 3.6.5.8.9 1.7.9 2.6 0 2.6-2.2 4.4-5.2 4.4s-5.2-1.8-5.2-4.4c0-.9.4-1.8.9-2.6.7-1.1 1.4-2.2 1.7-3.6.4-1.7 1.3-3 2.6-3Z" fill="#d9ecc4" />
      {/* hueso */}
      <circle cx="12" cy="14.4" r="2.7" fill="#8a5a3b" />
      <circle cx="11.1" cy="13.6" r="0.7" fill="#b07b55" />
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
