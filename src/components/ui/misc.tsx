import type { LucideIcon } from "lucide-react";
import * as React from "react";
import { cn } from "@/lib/utils";

export function PageHeader({
  title,
  description,
  actions,
  className,
}: {
  title: string;
  description?: React.ReactNode;
  actions?: React.ReactNode;
  className?: string;
}) {
  return (
    <div className={cn("mb-6 flex flex-col gap-3 sm:flex-row sm:items-end sm:justify-between", className)}>
      <div className="min-w-0">
        <h1 className="text-xl font-semibold tracking-[-0.015em] text-ink">{title}</h1>
        {description && <div className="mt-1 text-[13px] text-ink-muted">{description}</div>}
      </div>
      {actions && <div className="flex flex-wrap items-center gap-2">{actions}</div>}
    </div>
  );
}

export function EmptyState({
  icon: Icon,
  title,
  description,
  action,
  className,
}: {
  icon: LucideIcon;
  title: string;
  description?: string;
  action?: React.ReactNode;
  className?: string;
}) {
  return (
    <div className={cn("flex flex-col items-center justify-center gap-3 px-6 py-14 text-center", className)}>
      <span className="flex size-9 items-center justify-center rounded-lg border border-sand-200 bg-sand-50 text-ink-muted">
        <Icon className="size-4" aria-hidden />
      </span>
      <div>
        <p className="text-[13px] font-medium text-ink">{title}</p>
        {description && <p className="mt-1 max-w-xs text-xs leading-relaxed text-ink-muted">{description}</p>}
      </div>
      {action}
    </div>
  );
}

export function Alert({
  tone = "info",
  title,
  children,
  className,
}: {
  tone?: "info" | "warning" | "danger" | "success";
  title?: string;
  children?: React.ReactNode;
  className?: string;
}) {
  const tones = {
    info: "border-info-700/15 bg-info-50 text-info-700",
    warning: "border-warning-700/15 bg-warning-50 text-warning-700",
    danger: "border-danger-600/15 bg-danger-50 text-danger-600",
    success: "border-sage-600/15 bg-sage-50 text-sage-800",
  } as const;
  return (
    <div
      role={tone === "danger" ? "alert" : "status"}
      className={cn("rounded-lg border px-3.5 py-2.5 text-[13px] leading-relaxed", tones[tone], className)}
    >
      {title && <p className="font-semibold">{title}</p>}
      {children && <div className={cn(title && "mt-0.5")}>{children}</div>}
    </div>
  );
}

export function Skeleton({ className }: { className?: string }) {
  return <div className={cn("animate-pulse rounded-md bg-sand-100", className)} aria-hidden />;
}

export function Stat({ label, value, hint }: { label: string; value: React.ReactNode; hint?: React.ReactNode }) {
  return (
    <div className="min-w-0">
      <p className="text-xs text-ink-muted">{label}</p>
      <p className="tabular mt-1 text-lg font-semibold tracking-tight text-ink">{value}</p>
      {hint && <p className="mt-0.5 truncate text-[11px] text-ink-faint">{hint}</p>}
    </div>
  );
}

/** Franja de indicadores separados por líneas finas (sin tarjetas). */
export function StatStrip({
  items,
  className,
}: {
  items: Array<{ label: string; value: React.ReactNode; hint?: React.ReactNode; muted?: boolean }>;
  className?: string;
}) {
  return (
    <dl
      className={cn(
        "grid grid-cols-2 overflow-hidden rounded-[var(--radius-card)] border border-sand-200 bg-white lg:grid-cols-4",
        className,
      )}
    >
      {items.map((it, i) => (
        <div
          key={it.label}
          className={cn(
            "border-sand-200 px-4 py-3.5",
            i % 2 === 1 && "border-l",
            i >= 2 && "border-t lg:border-t-0",
            i >= 1 && "lg:border-l",
          )}
        >
          <dt className="text-xs text-ink-muted">{it.label}</dt>
          <dd className={cn("tabular mt-1.5 text-2xl font-semibold tracking-tight", it.muted ? "text-ink-faint" : "text-ink")}>
            {it.value}
          </dd>
          {it.hint && <p className="mt-0.5 text-[11px] text-ink-faint">{it.hint}</p>}
        </div>
      ))}
    </dl>
  );
}

/** Lista de propiedades clave-valor estilo panel lateral. */
export function PropertyList({ children, className }: { children: React.ReactNode; className?: string }) {
  return <dl className={cn("grid gap-y-2.5 text-[13px]", className)}>{children}</dl>;
}

export function Property({ label, children }: { label: string; children: React.ReactNode }) {
  const empty = children === null || children === undefined || children === "" || children === false;
  return (
    <div className="grid grid-cols-[112px_1fr] items-baseline gap-3">
      <dt className="truncate text-xs text-ink-muted">{label}</dt>
      <dd className={cn("min-w-0 break-words", empty ? "text-ink-faint" : "text-ink")}>{empty ? "—" : children}</dd>
    </div>
  );
}
