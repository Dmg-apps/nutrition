import { clsx, type ClassValue } from "clsx";
import { twMerge } from "tailwind-merge";

export function cn(...inputs: ClassValue[]) {
  return twMerge(clsx(inputs));
}

const dateFormatter = new Intl.DateTimeFormat("es-ES", { day: "2-digit", month: "short", year: "numeric" });
const numberFormatter = new Intl.NumberFormat("es-ES", { maximumFractionDigits: 1 });

/** Formatea 'YYYY-MM-DD' o Date como "05 mar 2026". */
export function formatDate(value: string | Date | null | undefined): string {
  if (!value) return "—";
  const d = typeof value === "string" ? new Date(value.length === 10 ? `${value}T00:00:00` : value) : value;
  return dateFormatter.format(d);
}

export function formatNumber(value: number | string | null | undefined, unit?: string): string {
  if (value === null || value === undefined || value === "") return "—";
  const n = typeof value === "string" ? Number(value) : value;
  if (Number.isNaN(n)) return "—";
  return unit ? `${numberFormatter.format(n)} ${unit}` : numberFormatter.format(n);
}

/** Fecha de hoy en formato ISO local (YYYY-MM-DD). */
export function todayIso(): string {
  const d = new Date();
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`;
}

export function initials(first: string, last?: string | null): string {
  return `${first.charAt(0)}${last?.charAt(0) ?? ""}`.toUpperCase();
}

/** Fecha ISO (YYYY-MM-DD) de hace `days` días; null si no hay límite. */
export function isoDaysAgo(days: number | null): string | null {
  return days ? new Date(Date.now() - days * 86_400_000).toISOString().slice(0, 10) : null;
}

/**
 * Pone en mayúscula solo la primera letra ("domingo, 29 de noviembre" → "Domingo, 29 de noviembre").
 * No usar la clase CSS `capitalize`: pondría en mayúscula cada palabra ("De Noviembre").
 */
export function capitalizeFirst(text: string): string {
  return text.charAt(0).toLocaleUpperCase("es-ES") + text.slice(1);
}
