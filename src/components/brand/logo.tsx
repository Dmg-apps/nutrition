import { cn } from "@/lib/utils";

export function LogoMark({ className }: { className?: string }) {
  return (
    <svg viewBox="0 0 32 32" className={cn("size-8", className)} aria-hidden>
      <rect width="32" height="32" rx="9" fill="#2f4a3a" />
      <path
        d="M10 22c0-7 4.5-11.5 12.5-12.5-.6 8-5 12.5-12.5 12.5Z"
        fill="#adc3ad"
      />
      <path d="M10 22c3-3.2 6-5.6 9-7.4" stroke="#2f4a3a" strokeWidth="1.6" strokeLinecap="round" fill="none" />
    </svg>
  );
}

export function Logo({ className }: { className?: string }) {
  return (
    <span className={cn("inline-flex items-center gap-2.5", className)}>
      <LogoMark />
      <span className="text-lg font-semibold tracking-tight text-sage-900">
        Nutri<span className="text-sage-600">Life</span>
      </span>
    </span>
  );
}
