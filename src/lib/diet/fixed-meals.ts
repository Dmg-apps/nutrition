/**
 * Comidas fijas: lo que el paciente quiere comer siempre en un momento del día
 * (p. ej. desayuno de café con leche y tostadas). Sin dependencias de servidor.
 */
import { z } from "zod";
import { totalsFor } from "@/lib/nutrition/recipes";
import { MEAL_LABEL, type MealSlot } from "@/lib/nutrition/schedule";
import { formatQty } from "@/lib/nutrition/units";
import { allowedFoods, exclusionReason, type PatientConstraints, type PlanItem } from "./plan";

export const MEAL_SLOTS = ["desayuno", "media_manana", "comida", "merienda", "cena", "recena"] as const satisfies readonly MealSlot[];

/** Comida fija tal como se guarda en la ficha (`patients.fixed_meals`). */
export const fixedMealSchema = z.object({
  slot: z.enum(MEAL_SLOTS),
  title: z.string().trim().min(1, "Pon un nombre a la comida").max(120),
  /** true: se respetan los gramos exactos; false: se ajustan a las kcal de esa comida. */
  exact: z.boolean(),
  items: z
    .array(
      z.object({
        food_id: z.uuid(),
        name: z.string().max(160),
        grams: z.number().gt(0).max(1500),
        /** Copia de la unidad del alimento, solo para mostrar la cantidad (g o ml). */
        unit: z.enum(["g", "ml"]).optional(),
        density_g_ml: z.number().min(0.5).max(2).optional(),
      }),
    )
    .min(1, "Añade al menos un alimento")
    .max(15),
});
export type FixedMeal = z.infer<typeof fixedMealSchema>;

export const fixedMealsSchema = z
  .array(fixedMealSchema)
  .max(6)
  .refine((list) => new Set(list.map((m) => m.slot)).size === list.length, "Solo puede haber una comida fija por momento del día");

/** Solicitud del paciente desde el portal (`patient_preferences.fixed_meals`). */
export const fixedMealRequestSchema = z.object({ slot: z.enum(MEAL_SLOTS), description: z.string().trim().min(1).max(300) });
export type FixedMealRequest = z.infer<typeof fixedMealRequestSchema>;

/** Lectura tolerante de lo guardado en la base de datos (descarta lo que no cuadre). */
export function parseFixedMeals(raw: unknown): FixedMeal[] {
  if (!Array.isArray(raw)) return [];
  return raw.flatMap((m) => {
    const r = fixedMealSchema.safeParse(m);
    return r.success ? [r.data] : [];
  });
}

export function parseFixedMealRequests(raw: unknown): FixedMealRequest[] {
  if (!Array.isArray(raw)) return [];
  return raw.flatMap((m) => {
    const r = fixedMealRequestSchema.safeParse(m);
    return r.success ? [r.data] : [];
  });
}

/** Texto legible: "Café con leche y tostadas: leche semidesnatada 200 g, pan integral 60 g". */
export function describeFixedMeal(m: FixedMeal): string {
  return `${m.title}: ${m.items.map((i) => `${i.name.toLowerCase()} ${formatQty(i.grams, i)}`).join(", ")}`;
}

export function sortBySlot<T extends { slot: MealSlot }>(list: T[]): T[] {
  return [...list].sort((a, b) => MEAL_SLOTS.indexOf(a.slot) - MEAL_SLOTS.indexOf(b.slot));
}

// ---------------------------------------------------------------------------
// Uso en el generador
// ---------------------------------------------------------------------------
export interface ResolvedFixedMeal {
  slot: MealSlot;
  title: string;
  exact: boolean;
  items: PlanItem[];
}

export interface SkeletonSlot {
  slot: MealSlot;
  label: string;
  time: string;
  kcal: number;
  pct: number;
}

/**
 * Prepara las comidas fijas para un plan:
 * - descarta las de momentos del día que no están en el plan (con aviso);
 * - quita alimentos no aptos (alérgenos, dieta, aversiones) por seguridad (con aviso);
 * - si alguna respeta gramos exactos, reparte la energía restante entre las demás comidas
 *   para que el total del día siga cuadrando con el objetivo.
 */
export function applyFixedMeals(
  skeleton: SkeletonSlot[],
  fixed: ResolvedFixedMeal[],
  constraints: PatientConstraints,
  targetKcal: number,
): { skeleton: SkeletonSlot[]; fixed: Map<MealSlot, ResolvedFixedMeal>; warnings: string[] } {
  const warnings: string[] = [];
  const map = new Map<MealSlot, ResolvedFixedMeal>();
  const slots = new Set(skeleton.map((s) => s.slot));
  for (const m of fixed) {
    if (!slots.has(m.slot)) {
      warnings.push(`La comida fija de ${MEAL_LABEL[m.slot].toLowerCase()} («${m.title}») no entra en un plan con este número de comidas.`);
      continue;
    }
    const safe = allowedFoods(m.items.map((i) => i.food), constraints);
    const removed = m.items.filter((i) => !safe.includes(i.food));
    for (const r of removed) {
      warnings.push(`Comida fija «${m.title}»: se ha quitado ${r.food.name} (${exclusionReason(r.food, constraints)}).`);
    }
    const items = m.items.filter((i) => safe.includes(i.food));
    if (items.length) map.set(m.slot, { ...m, items });
  }

  const exactKcal = new Map<MealSlot, number>();
  for (const [slot, m] of map) if (m.exact) exactKcal.set(slot, Math.round(totalsFor(m.items).kcal));
  if (!exactKcal.size) return { skeleton, fixed: map, warnings };

  const fixedTotal = [...exactKcal.values()].reduce((a, b) => a + b, 0);
  const flexible = skeleton.filter((s) => !exactKcal.has(s.slot));
  const flexibleTotal = flexible.reduce((a, s) => a + s.kcal, 0);
  const remaining = Math.max(0, targetKcal - fixedTotal);
  if (fixedTotal > targetKcal * 0.6) {
    warnings.push(`Las comidas fijas con cantidades exactas suman ${fixedTotal} kcal, más del 60 % del objetivo diario; revisa el reparto.`);
  }
  const factor = flexibleTotal > 0 ? remaining / flexibleTotal : 0;
  return {
    skeleton: skeleton.map((s) => (exactKcal.has(s.slot) ? { ...s, kcal: exactKcal.get(s.slot)! } : { ...s, kcal: Math.round(s.kcal * factor) })),
    fixed: map,
    warnings,
  };
}
