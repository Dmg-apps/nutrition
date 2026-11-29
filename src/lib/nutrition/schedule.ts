/**
 * Ventana de alimentación, ayuno intermitente y horarios de comidas.
 * Las horas se manejan como minutos desde medianoche ('HH:MM').
 */

export function parseTime(value: string): number {
  const match = /^(\d{1,2}):(\d{2})(?::\d{2})?$/.exec(value);
  if (!match) throw new Error(`Hora no válida: ${value}`);
  const h = Number(match[1]);
  const m = Number(match[2]);
  if (h > 23 || m > 59) throw new Error(`Hora no válida: ${value}`);
  return h * 60 + m;
}

export function formatTime(minutes: number): string {
  const normalized = ((Math.round(minutes) % 1440) + 1440) % 1440;
  const h = Math.floor(normalized / 60);
  const m = normalized % 60;
  return `${String(h).padStart(2, "0")}:${String(m).padStart(2, "0")}`;
}

/** Duración de la ventana en minutos. Soporta ventanas que cruzan medianoche. */
export function windowMinutes(start: string, end: string): number {
  const s = parseTime(start);
  const e = parseTime(end);
  const diff = e - s;
  if (diff === 0) throw new Error("La ventana no puede empezar y terminar a la misma hora");
  return diff > 0 ? diff : diff + 1440;
}

/** Horas de alimentación (con decimales) entre inicio y fin de la ventana. */
export function eatingHours(start: string, end: string): number {
  return Math.round((windowMinutes(start, end) / 60) * 100) / 100;
}

/** Hora de fin de la ventana dados el inicio y las horas de ayuno. */
export function windowEndFromFasting(start: string, fastingHours: number): string {
  if (!(fastingHours > 0 && fastingHours < 24)) throw new Error("Horas de ayuno entre 1 y 23");
  return formatTime(parseTime(start) + (24 - fastingHours) * 60);
}

/** Comprueba que una hora concreta cae dentro de la ventana (incluidos los extremos). */
export function isWithinWindow(time: string, start: string, end: string): boolean {
  const t = parseTime(time);
  const s = parseTime(start);
  const offset = (t - s + 1440) % 1440;
  return offset <= windowMinutes(start, end);
}

/**
 * Reparte `meals` comidas de forma equidistante dentro de la ventana.
 * La primera comida coincide con la apertura y la última termina
 * `lastMealBufferMin` minutos antes del cierre (por defecto 30).
 * Redondea a múltiplos de 15 minutos sin salir de la ventana.
 */
export function suggestMealTimes(start: string, end: string, meals: number, lastMealBufferMin = 30): string[] {
  if (!Number.isInteger(meals) || meals < 1 || meals > 8) throw new Error("Número de comidas entre 1 y 8");
  const s = parseTime(start);
  const total = windowMinutes(start, end);
  const usable = Math.max(0, total - lastMealBufferMin);
  if (meals === 1) return [formatTime(s + roundDown15(usable / 2))];
  const step = usable / (meals - 1);
  return Array.from({ length: meals }, (_, i) => {
    const offset = i === 0 ? 0 : Math.min(usable, roundTo15(step * i));
    return formatTime(s + offset);
  });
}

function roundTo15(n: number): number {
  return Math.round(n / 15) * 15;
}
function roundDown15(n: number): number {
  return Math.floor(n / 15) * 15;
}

export type MealSlot = "desayuno" | "media_manana" | "comida" | "merienda" | "cena" | "recena";

export const MEAL_LABEL: Record<MealSlot, string> = {
  desayuno: "Desayuno",
  media_manana: "Media mañana",
  comida: "Comida",
  merienda: "Merienda",
  cena: "Cena",
  recena: "Recena",
};

/** Reparto energético orientativo por número de comidas (porcentajes que suman 100). */
export const MEAL_DISTRIBUTION: Record<number, Array<[MealSlot, number]>> = {
  1: [["comida", 100]],
  2: [
    ["comida", 55],
    ["cena", 45],
  ],
  3: [
    ["desayuno", 30],
    ["comida", 40],
    ["cena", 30],
  ],
  4: [
    ["desayuno", 25],
    ["comida", 35],
    ["merienda", 15],
    ["cena", 25],
  ],
  5: [
    ["desayuno", 20],
    ["media_manana", 10],
    ["comida", 35],
    ["merienda", 10],
    ["cena", 25],
  ],
  6: [
    ["desayuno", 20],
    ["media_manana", 10],
    ["comida", 30],
    ["merienda", 10],
    ["cena", 20],
    ["recena", 10],
  ],
};

export function mealPlanSkeleton(
  targetKcal: number,
  meals: number,
  window: { start: string; end: string },
): Array<{ slot: MealSlot; label: string; time: string; kcal: number; pct: number }> {
  const distribution = MEAL_DISTRIBUTION[meals];
  if (!distribution) throw new Error("Número de comidas entre 1 y 6");
  const times = suggestMealTimes(window.start, window.end, meals);
  return distribution.map(([slot, pct], i) => ({
    slot,
    label: MEAL_LABEL[slot],
    time: times[i],
    pct,
    kcal: Math.round((targetKcal * pct) / 100),
  }));
}
