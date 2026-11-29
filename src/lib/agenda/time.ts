/**
 * Fechas y horas de la agenda en la zona horaria de la consulta.
 * El servidor (Cloudflare) funciona en UTC: nunca usamos la zona del proceso.
 */
export const DEFAULT_TZ = "Europe/Madrid";

/** Diferencia (minutos) entre la hora local de `tz` y UTC en el instante `date`. */
export function tzOffsetMinutes(date: Date, tz: string): number {
  const parts = new Intl.DateTimeFormat("en-US", {
    timeZone: tz,
    hourCycle: "h23",
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
    hour: "2-digit",
    minute: "2-digit",
    second: "2-digit",
  }).formatToParts(date);
  const get = (t: string) => Number(parts.find((p) => p.type === t)?.value);
  const asUtc = Date.UTC(get("year"), get("month") - 1, get("day"), get("hour"), get("minute"), get("second"));
  return Math.round((asUtc - date.getTime()) / 60000);
}

/** Convierte fecha 'YYYY-MM-DD' + hora 'HH:MM' locales de `tz` a un instante UTC. */
export function zonedToUtc(dateIso: string, time: string, tz: string = DEFAULT_TZ): Date {
  const [y, m, d] = dateIso.split("-").map(Number);
  const [hh, mm] = time.split(":").map(Number);
  if ([y, m, d, hh, mm].some((n) => Number.isNaN(n))) throw new Error("Fecha u hora no válida");
  const guess = Date.UTC(y, m - 1, d, hh, mm);
  // Dos pasadas para resolver correctamente los días de cambio de hora.
  let offset = tzOffsetMinutes(new Date(guess), tz);
  let result = guess - offset * 60000;
  const offset2 = tzOffsetMinutes(new Date(result), tz);
  if (offset2 !== offset) {
    offset = offset2;
    result = guess - offset * 60000;
  }
  return new Date(result);
}

/** Partes locales (fecha ISO, hora, día de la semana 1=lunes) de un instante en `tz`. */
export function zonedParts(instant: Date | string, tz: string = DEFAULT_TZ) {
  const d = typeof instant === "string" ? new Date(instant) : instant;
  const parts = new Intl.DateTimeFormat("en-CA", {
    timeZone: tz,
    hourCycle: "h23",
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
    hour: "2-digit",
    minute: "2-digit",
    weekday: "short",
  }).formatToParts(d);
  const get = (t: string) => parts.find((p) => p.type === t)?.value ?? "";
  const weekdayIdx = ["Mon", "Tue", "Wed", "Thu", "Fri", "Sat", "Sun"].indexOf(get("weekday")) + 1;
  return {
    date: `${get("year")}-${get("month")}-${get("day")}`,
    time: `${get("hour")}:${get("minute")}`,
    minutesOfDay: Number(get("hour")) * 60 + Number(get("minute")),
    weekday: weekdayIdx,
  };
}

/** Suma días a una fecha ISO (sin zona horaria). */
export function addDays(dateIso: string, days: number): string {
  const [y, m, d] = dateIso.split("-").map(Number);
  const dt = new Date(Date.UTC(y, m - 1, d + days));
  return dt.toISOString().slice(0, 10);
}

/** Lunes de la semana de `dateIso`. */
export function startOfWeek(dateIso: string): string {
  const [y, m, d] = dateIso.split("-").map(Number);
  const dow = new Date(Date.UTC(y, m - 1, d)).getUTCDay(); // 0 = domingo
  return addDays(dateIso, dow === 0 ? -6 : 1 - dow);
}

export function startOfMonth(dateIso: string): string {
  return `${dateIso.slice(0, 7)}-01`;
}

export function daysInMonth(dateIso: string): number {
  const [y, m] = dateIso.split("-").map(Number);
  return new Date(Date.UTC(y, m, 0)).getUTCDate();
}

export function todayIn(tz: string = DEFAULT_TZ): string {
  return zonedParts(new Date(), tz).date;
}

const longDate = (tz: string) =>
  new Intl.DateTimeFormat("es-ES", { timeZone: tz, weekday: "long", day: "numeric", month: "long" });

export function formatLongDate(instant: Date | string, tz: string = DEFAULT_TZ): string {
  return longDate(tz).format(typeof instant === "string" ? new Date(instant) : instant);
}

/** Formatea una fecha ISO local (sin hora) en español, p. ej. "lunes, 3 de marzo". */
export function formatIsoDate(dateIso: string, opts: Intl.DateTimeFormatOptions = { weekday: "long", day: "numeric", month: "long" }) {
  const [y, m, d] = dateIso.split("-").map(Number);
  return new Intl.DateTimeFormat("es-ES", { timeZone: "UTC", ...opts }).format(new Date(Date.UTC(y, m - 1, d)));
}
