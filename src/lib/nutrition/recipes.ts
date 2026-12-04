/**
 * Cálculo nutricional de recetas: determinista, a partir de la composición
 * por 100 g de cada alimento y los gramos de cada ingrediente.
 */

export interface FoodComposition {
  kcal: number;
  protein_g: number;
  carbs_g: number;
  sugars_g: number | null;
  fat_g: number;
  sat_fat_g: number | null;
  fiber_g: number;
  salt_g: number | null;
  allergens: string[];
  origin: "vegetal" | "lacteo" | "huevo" | "pescado" | "marisco" | "carne" | "miel";
  /** "g" o "ml" (solo afecta a cómo se muestran las cantidades). */
  unit?: string;
  density_g_ml?: number;
}

export interface IngredientInput {
  grams: number;
  food: FoodComposition;
}

export interface NutritionTotals {
  grams: number;
  kcal: number;
  protein_g: number;
  carbs_g: number;
  sugars_g: number;
  fat_g: number;
  sat_fat_g: number;
  fiber_g: number;
  salt_g: number;
}

const ZERO: NutritionTotals = { grams: 0, kcal: 0, protein_g: 0, carbs_g: 0, sugars_g: 0, fat_g: 0, sat_fat_g: 0, fiber_g: 0, salt_g: 0 };

const n = (v: number | string | null | undefined) => (v == null ? 0 : Number(v));

export function totalsFor(ingredients: IngredientInput[]): NutritionTotals {
  const t = { ...ZERO };
  for (const { grams, food } of ingredients) {
    if (!(grams > 0)) continue;
    const f = grams / 100;
    t.grams += grams;
    t.kcal += n(food.kcal) * f;
    t.protein_g += n(food.protein_g) * f;
    t.carbs_g += n(food.carbs_g) * f;
    t.sugars_g += n(food.sugars_g) * f;
    t.fat_g += n(food.fat_g) * f;
    t.sat_fat_g += n(food.sat_fat_g) * f;
    t.fiber_g += n(food.fiber_g) * f;
    t.salt_g += n(food.salt_g) * f;
  }
  return t;
}

export function divide(t: NutritionTotals, by: number): NutritionTotals {
  const d = by > 0 ? by : 1;
  return Object.fromEntries(Object.entries(t).map(([k, v]) => [k, v / d])) as unknown as NutritionTotals;
}

/** Redondeo para mostrar: kcal y gramos de comida a entero; macros a 1 decimal; sal a 2. */
export function rounded(t: NutritionTotals): NutritionTotals {
  const r1 = (v: number) => Math.round(v * 10) / 10;
  return {
    grams: Math.round(t.grams),
    kcal: Math.round(t.kcal),
    protein_g: r1(t.protein_g),
    carbs_g: r1(t.carbs_g),
    sugars_g: r1(t.sugars_g),
    fat_g: r1(t.fat_g),
    sat_fat_g: r1(t.sat_fat_g),
    fiber_g: r1(t.fiber_g),
    salt_g: Math.round(t.salt_g * 100) / 100,
  };
}

/** Reparto energético (% de kcal) de proteínas, hidratos y grasas. */
export function energySplit(t: NutritionTotals): { protein: number; carbs: number; fat: number } {
  const p = t.protein_g * 4;
  const c = t.carbs_g * 4;
  const f = t.fat_g * 9;
  const total = p + c + f;
  if (total <= 0) return { protein: 0, carbs: 0, fat: 0 };
  return { protein: Math.round((p / total) * 100), carbs: Math.round((c / total) * 100), fat: Math.round((f / total) * 100) };
}

/** Alérgenos presentes en la receta (unión de los de sus ingredientes). */
export function recipeAllergens(ingredients: IngredientInput[]): string[] {
  return [...new Set(ingredients.flatMap((i) => i.food.allergens))].sort();
}

export type DietLabel = "vegana" | "vegetariana" | "pescetariana" | "sin_gluten" | "sin_lactosa_leche" | "alta_proteina" | "alta_fibra";

export const DIET_LABEL_TEXT: Record<DietLabel, string> = {
  vegana: "Vegana",
  vegetariana: "Vegetariana",
  pescetariana: "Pescetariana",
  sin_gluten: "Sin gluten",
  sin_lactosa_leche: "Sin leche",
  alta_proteina: "Alta en proteína",
  alta_fibra: "Alta en fibra",
};

/**
 * Etiquetas calculadas (no declarativas). Criterios de "alto en" según el
 * Reglamento (CE) 1924/2006: proteína ≥ 20 % de la energía; fibra ≥ 6 g/100 g.
 */
export function deriveDietLabels(ingredients: IngredientInput[]): DietLabel[] {
  if (ingredients.length === 0) return [];
  const origins = new Set(ingredients.map((i) => i.food.origin));
  const allergens = new Set(recipeAllergens(ingredients));
  const labels: DietLabel[] = [];
  const animalFlesh = origins.has("carne") || origins.has("pescado") || origins.has("marisco");
  if ([...origins].every((o) => o === "vegetal")) labels.push("vegana");
  if (!animalFlesh) labels.push("vegetariana");
  if (!origins.has("carne")) labels.push("pescetariana");
  if (!allergens.has("gluten")) labels.push("sin_gluten");
  if (!allergens.has("leche")) labels.push("sin_lactosa_leche");
  const t = totalsFor(ingredients);
  const split = energySplit(t);
  if (t.kcal > 0 && split.protein >= 20) labels.push("alta_proteina");
  if (t.grams > 0 && (t.fiber_g / t.grams) * 100 >= 6) labels.push("alta_fibra");
  return labels;
}
