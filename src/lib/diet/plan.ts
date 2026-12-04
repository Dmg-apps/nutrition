/**
 * Lógica determinista del generador de dietas: filtros de seguridad,
 * ajuste de cantidades, totales y lista de la compra. Sin IA.
 */
import { totalsFor, type FoodComposition, type NutritionTotals } from "@/lib/nutrition/recipes";
import type { Measurable } from "@/lib/nutrition/units";
export { formatShoppingQty } from "@/lib/nutrition/units";

export interface PlanFood extends FoodComposition {
  id: string;
  name: string;
  category: string;
}

export interface PatientConstraints {
  excludedAllergens: string[];
  diet: string;
  aversions: string[];
}

/** Intolerancias que, por seguridad, excluyen alimentos con un alérgeno declarado. */
const INTOLERANCE_TO_ALLERGEN: Record<string, string> = {
  lactosa: "leche",
  gluten_no_celiaca: "gluten",
};

const DIET_FORBIDDEN_ORIGINS: Record<string, string[]> = {
  vegana: ["lacteo", "huevo", "pescado", "marisco", "carne", "miel"],
  vegetariana: ["pescado", "marisco", "carne"],
  ovolactovegetariana: ["pescado", "marisco", "carne"],
  ovovegetariana: ["pescado", "marisco", "carne", "lacteo"],
  lactovegetariana: ["pescado", "marisco", "carne", "huevo"],
  pescetariana: ["carne"],
};

export function normalize(text: string): string {
  return text
    .toLowerCase()
    .normalize("NFD")
    .replace(/[̀-ͯ]/g, "")
    .trim();
}

export function buildConstraints(input: {
  diet: string;
  allergies: string[];
  intolerances: string[];
  aversions: string[];
  declared?: { allergies: string[]; intolerances: string[]; dislikes: string[] } | null;
}): PatientConstraints {
  const allergens = new Set([...input.allergies, ...(input.declared?.allergies ?? [])]);
  for (const i of [...input.intolerances, ...(input.declared?.intolerances ?? [])]) {
    const a = INTOLERANCE_TO_ALLERGEN[i];
    if (a) allergens.add(a);
  }
  if (input.diet === "sin_gluten") allergens.add("gluten");
  const aversions = [...new Set([...input.aversions, ...(input.declared?.dislikes ?? [])].map(normalize).filter((a) => a.length >= 3))];
  return { excludedAllergens: [...allergens].sort(), diet: input.diet, aversions };
}

/** Motivo por el que un alimento queda excluido, o null si es apto. */
export function exclusionReason(food: Pick<PlanFood, "name" | "allergens" | "origin">, c: PatientConstraints): string | null {
  const allergen = food.allergens.find((a) => c.excludedAllergens.includes(a));
  if (allergen) return `alérgeno: ${allergen}`;
  const forbidden = DIET_FORBIDDEN_ORIGINS[c.diet];
  if (forbidden?.includes(food.origin)) return `dieta ${c.diet}`;
  const name = normalize(food.name);
  const aversion = c.aversions.find((a) => name.includes(a));
  if (aversion) return `aversión: ${aversion}`;
  return null;
}

export function allowedFoods<T extends Pick<PlanFood, "name" | "allergens" | "origin">>(foods: T[], c: PatientConstraints): T[] {
  return foods.filter((f) => exclusionReason(f, c) === null);
}

export interface PlanItem {
  food: PlanFood;
  grams: number;
  note?: string;
}

/** Redondea a múltiplos de `step` g (mínimo `step`; condimentos < 10 g se redondean a 1 g). */
export function roundGrams(g: number, step = 5): number {
  if (g < 10) return Math.max(1, Math.round(g));
  return Math.max(step, Math.round(g / step) * step);
}

/**
 * Escala proporcionalmente los ingredientes de una comida para acercarla a
 * `targetKcal`, manteniendo el reparto elegido. El factor se limita a
 * [0,5 – 2,0] para no desvirtuar raciones.
 */
export function scaleMealToTarget(items: PlanItem[], targetKcal: number): { items: PlanItem[]; factor: number } {
  const current = totalsFor(items).kcal;
  if (current <= 0 || targetKcal <= 0) return { items, factor: 1 };
  const factor = Math.min(2, Math.max(0.5, targetKcal / current));
  return { items: items.map((i) => ({ ...i, grams: roundGrams(i.grams * factor) })), factor };
}

export function deviationPct(actual: number, target: number): number {
  if (target <= 0) return 0;
  return Math.round(((actual - target) / target) * 100);
}

export interface ShoppingRow extends Measurable {
  category: string;
  foodId: string;
  name: string;
  grams: number;
}

/** Periodos de la lista de la compra (el plan se repite hasta cubrirlos). */
export const SHOPPING_PERIODS = [
  { key: "semana", label: "1 semana", long: "1 semana (7 días)", days: 7 },
  { key: "quincena", label: "15 días", long: "15 días", days: 15 },
  { key: "mes", label: "1 mes", long: "1 mes (30 días)", days: 30 },
] as const;
export type ShoppingPeriod = (typeof SHOPPING_PERIODS)[number]["key"];

export function periodDays(period: string | null | undefined): number {
  return SHOPPING_PERIODS.find((p) => p.key === period)?.days ?? 7;
}

export function periodLabel(period: string | null | undefined): string {
  return SHOPPING_PERIODS.find((p) => p.key === period)?.long ?? "1 semana (7 días)";
}

export function isShoppingPeriod(v: unknown): v is ShoppingPeriod {
  return SHOPPING_PERIODS.some((p) => p.key === v);
}

/** Periodo por defecto: el que corresponde a la duración del plan. */
export function defaultPeriod(planDays: number): ShoppingPeriod {
  if (planDays >= 28) return "mes";
  if (planDays >= 14) return "quincena";
  return "semana";
}

/** Duraciones de plan que puede elegir el profesional. */
export const PLAN_DURATIONS = [
  { days: 1, label: "1 día" },
  { days: 3, label: "3 días" },
  { days: 7, label: "1 semana" },
  { days: 15, label: "15 días" },
  { days: 30, label: "1 mes" },
] as const;

export const FOLLOW_UP_OPTIONS = [
  { value: "semanal", label: "Semanal", planDays: 7 },
  { value: "quincenal", label: "Cada 15 días", planDays: 15 },
  { value: "mensual", label: "Mensual", planDays: 30 },
] as const;

/** Escala la lista del plan (de `planDays` días) para cubrir `days` días. */
export function scaleShoppingList(rows: ShoppingRow[], planDays: number, days: number): ShoppingRow[] {
  const f = planDays > 0 ? days / planDays : 1;
  return rows.map((r) => ({ ...r, grams: Math.round(r.grams * f) }));
}

/** Lista de la compra: suma los gramos de cada alimento en todo el plan, agrupada por categoría. */
export function shoppingList(items: Array<{ food: { id: string; name: string; category: string } & Measurable; grams: number }>): ShoppingRow[] {
  const map = new Map<string, ShoppingRow>();
  for (const i of items) {
    const row = map.get(i.food.id) ?? {
      category: i.food.category,
      foodId: i.food.id,
      name: i.food.name,
      grams: 0,
      unit: i.food.unit,
      density_g_ml: i.food.density_g_ml,
    };
    row.grams += Number(i.grams);
    map.set(i.food.id, row);
  }
  return [...map.values()]
    .map((r) => ({ ...r, grams: Math.round(r.grams) }))
    .sort((a, b) => a.category.localeCompare(b.category) || a.name.localeCompare(b.name, "es"));
}


export function dayTotals(items: PlanItem[]): NutritionTotals {
  return totalsFor(items);
}

/** Une en una sola línea los alimentos repetidos dentro de una comida. */
export function mergeDuplicates(items: PlanItem[]): PlanItem[] {
  const map = new Map<string, PlanItem>();
  for (const i of items) {
    const prev = map.get(i.food.id);
    map.set(i.food.id, prev ? { ...prev, grams: prev.grams + i.grams } : { ...i });
  }
  return [...map.values()];
}

/** Topes de ración por comida (g) para que las cantidades sean realistas. */
export const MAX_GRAMS_PER_MEAL: Record<string, number> = {
  grasas: 15,
  frutos_secos: 40,
  condimentos: 10,
  azucares: 25,
  suplementos: 40,
};

export function capPortions(items: PlanItem[]): PlanItem[] {
  return items.map((i) => {
    const cap = MAX_GRAMS_PER_MEAL[i.food.category];
    return cap && i.grams > cap ? { ...i, grams: cap } : i;
  });
}

type Macro = "protein" | "carbs" | "fat";

/** Macronutriente que más energía aporta al alimento (null si casi no aporta). */
export function dominantMacro(f: Pick<PlanFood, "protein_g" | "carbs_g" | "fat_g">): Macro | null {
  const p = Number(f.protein_g) * 4;
  const c = Number(f.carbs_g) * 4;
  const g = Number(f.fat_g) * 9;
  const total = p + c + g;
  if (total < 15) return null; // verduras de hoja, café, especias: no se tocan
  if (p >= c && p >= g) return "protein";
  if (c >= g) return "carbs";
  return "fat";
}

/**
 * Equilibra los macronutrientes de un día escalando por grupos (alimentos
 * proteicos, de hidratos y grasos) para acercarse a los objetivos. Ajuste
 * iterativo acotado a [0,5 – 1,8] por grupo. Devuelve los factores aplicados.
 */
export function balanceDayMacros(
  meals: PlanItem[][],
  targets: { proteinG: number; carbsG: number; fatG: number },
): { meals: PlanItem[][]; factors: Record<Macro, number> } {
  const factors: Record<Macro, number> = { protein: 1, carbs: 1, fat: 1 };
  const flat = meals.flat();
  const totals = () => {
    const t = { protein: 0, carbs: 0, fat: 0 };
    for (const i of flat) {
      const k = dominantMacro(i.food);
      const fct = k ? factors[k] : 1;
      const g = (i.grams * fct) / 100;
      t.protein += Number(i.food.protein_g) * g;
      t.carbs += Number(i.food.carbs_g) * g;
      t.fat += Number(i.food.fat_g) * g;
    }
    return t;
  };
  const target = { protein: targets.proteinG, carbs: targets.carbsG, fat: targets.fatG };
  for (let iter = 0; iter < 40; iter++) {
    const t = totals();
    for (const k of ["protein", "carbs", "fat"] as Macro[]) {
      if (t[k] <= 0 || target[k] <= 0) continue;
      const ratio = target[k] / t[k];
      factors[k] = Math.min(1.8, Math.max(0.5, factors[k] * Math.pow(ratio, 0.5)));
    }
  }
  const scaled = meals.map((items) =>
    items.map((i) => {
      const k = dominantMacro(i.food);
      return k ? { ...i, grams: i.grams * factors[k] } : i;
    }),
  );
  return { meals: scaled, factors };
}

export interface ShoppingBlock {
  /** Primer y último día (1-based) del plan que cubre. */
  from: number;
  to: number;
  /** true si el plan es más corto que el periodo y se ha repetido hasta cubrirlo. */
  repeated: boolean;
  rows: ShoppingRow[];
}

/**
 * Lista de la compra para un periodo:
 * - si el plan es más corto o igual que el periodo, el plan se repite (cantidades escaladas);
 * - si es más largo (p. ej. plan de 1 mes y compra semanal), una lista por bloque de días
 *   con lo que realmente se come en esos días.
 */
export function shoppingBlocks(
  items: Array<{ day: number; food: { id: string; name: string; category: string } & Measurable; grams: number }>,
  planDays: number,
  period: ShoppingPeriod,
): ShoppingBlock[] {
  const pDays = periodDays(period);
  if (pDays >= planDays) {
    return [{ from: 1, to: planDays, repeated: pDays > planDays, rows: scaleShoppingList(shoppingList(items), planDays, pDays) }];
  }
  const blocks: ShoppingBlock[] = [];
  for (let start = 0; start < planDays; start += pDays) {
    const end = Math.min(planDays, start + pDays);
    blocks.push({ from: start + 1, to: end, repeated: false, rows: shoppingList(items.filter((i) => i.day >= start && i.day < end)) });
  }
  return blocks;
}
