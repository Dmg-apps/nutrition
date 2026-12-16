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
  /** Alergias escritas a mano («Otras alergias»: kiwi, melocotón…), normalizadas. Se excluyen por nombre. */
  otherAllergies?: string[];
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

/**
 * Convierte texto libre («Otras alergias», «No me gusta…») en términos para excluir por nombre.
 * «Kiwi, melocotón y frutos rojos» → ["kiwi", "melocoton", "frutos rojos"];
 * «No me gusta el cacao» → ["cacao"].
 */
export function parseFoodTerms(text: string | null | undefined): string[] {
  if (!text) return [];
  return [
    ...new Set(
      normalize(text)
        .split(/[,;\n/.()]+|\s+y\s+|\s+e\s+|\s+o\s+|\s+ni\s+/)
        .map((t) =>
          t
            .trim()
            .replace(/^(no\s+me\s+gusta(n)?|no\s+soporto|no\s+tolero|no\s+como|odio|evitar|sin|nada\s+de)\s+/, "")
            .replace(/^(alergia|alergica|alergico|intolerancia)\s+(a\s+|al\s+|a la\s+|a los\s+|a las\s+)?/, "")
            .replace(/^(el|la|los|las|lo|un|una)\s+/, "")
            .replace(/\s+(en general|tampoco|nada)$/, "")
            .trim(),
        )
        .filter((t) => t.length >= 3 && !/^(ninguna|ninguno|nada|no)(\s|$)/.test(t)),
    ),
  ];
}

/** Compatibilidad: mismo análisis para «Otras alergias». */
export const parseOtherAllergies = parseFoodTerms;

/**
 * Palabras que el paciente usa para un grupo de alimentos. Cada término se amplía a otros nombres
 * (cacao → chocolate), a un origen (pescado) o a una categoría del catálogo (legumbres).
 */
const TERM_GROUPS: Record<string, { names?: string[]; origins?: string[]; categories?: string[] }> = {
  cacao: { names: ["chocolate", "cacao", "natillas de chocolate"] },
  chocolate: { names: ["chocolate", "cacao"] },
  pescado: { origins: ["pescado"], names: ["fumet"] },
  pescados: { origins: ["pescado"], names: ["fumet"] },
  marisco: { origins: ["marisco"] },
  mariscos: { origins: ["marisco"] },
  carne: { origins: ["carne"] },
  carnes: { origins: ["carne"] },
  "carne roja": { names: ["ternera", "cordero", "cerdo", "buey", "vaca", "entrecot", "solomillo", "chuleta", "hamburguesa", "caballo", "ciervo", "jabali"] },
  cerdo: { names: ["cerdo", "jamon", "chorizo", "lomo", "panceta", "bacon", "salchichon", "fuet", "morcilla", "manteca de cerdo", "costillas"] },
  embutido: { names: ["jamon", "chorizo", "salchichon", "fuet", "salami", "mortadela", "fiambre", "morcilla", "salchicha", "pate"] },
  lacteos: { origins: ["lacteo"] },
  lacteo: { origins: ["lacteo"] },
  legumbres: { categories: ["legumbres"] },
  "frutos secos": { categories: ["frutos_secos"] },
  verdura: { categories: ["verduras"] },
  verduras: { categories: ["verduras"] },
  fruta: { categories: ["frutas"] },
  setas: { names: ["seta", "champinon", "shiitake", "girgola"] },
  seta: { names: ["seta", "champinon", "shiitake", "girgola"] },
  champinon: { names: ["champinon"] },
  champinones: { names: ["champinon"] },
  nuez: { names: ["nuez", "nueces"] },
  picante: { names: ["guindilla", "chile", "curry", "pimienta"] },
  huevo: { origins: ["huevo"], names: ["huevo", "tortilla francesa", "tortilla de patatas", "huevos revueltos", "clara", "yema"] },
  huevos: { origins: ["huevo"], names: ["huevo", "tortilla francesa", "tortilla de patatas", "huevos revueltos", "clara", "yema"] },
  dulce: { categories: ["azucares"] },
  dulces: { categories: ["azucares"] },
  alcohol: { names: ["cerveza", "vino", "cava", "sangria"] },
};

/** Formas a buscar: el término y su singular («tomates» → «tomate», «melones» → «melon»). */
function forms(term: string): string[] {
  const out = [term];
  if (term.length > 3 && term.endsWith("s")) out.push(term.slice(0, -1));
  if (term.length > 4 && term.endsWith("es")) out.push(term.slice(0, -2));
  return out;
}

type MatchableFood = Pick<PlanFood, "name" | "allergens" | "origin"> & { category?: string };

/** ¿El término del paciente se refiere a este alimento? */
export function termMatchesFood(term: string, food: MatchableFood): boolean {
  const name = normalize(food.name);
  const group = TERM_GROUPS[term];
  if (group) {
    if (group.origins?.includes(food.origin)) return true;
    if (food.category && group.categories?.includes(food.category)) return true;
    if (group.names?.some((n) => nameMatches(name, n))) return true;
  }
  return forms(term).some((t) => nameMatches(name, t));
}

/** ¿El nombre contiene el término como palabra completa, admitiendo plural («kiwi» → «Kiwis»; «pan» no casa con «Panceta»)? */
function nameMatches(name: string, term: string): boolean {
  const escaped = term.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
  return new RegExp(`(^|[^a-z0-9])${escaped}(s|es)?([^a-z0-9]|$)`).test(name);
}

export function buildConstraints(input: {
  diet: string;
  allergies: string[];
  intolerances: string[];
  aversions: string[];
  allergiesOther?: string | null;
  declared?: { allergies: string[]; intolerances: string[]; dislikes: string[]; allergiesOther?: string | null } | null;
}): PatientConstraints {
  const allergens = new Set([...input.allergies, ...(input.declared?.allergies ?? [])]);
  for (const i of [...input.intolerances, ...(input.declared?.intolerances ?? [])]) {
    const a = INTOLERANCE_TO_ALLERGEN[i];
    if (a) allergens.add(a);
  }
  if (input.diet === "sin_gluten") allergens.add("gluten");
  const aversions = [...new Set([...input.aversions, ...(input.declared?.dislikes ?? [])].flatMap((a) => parseFoodTerms(a)))];
  const otherAllergies = [...new Set([...parseOtherAllergies(input.allergiesOther), ...parseOtherAllergies(input.declared?.allergiesOther)])];
  return { excludedAllergens: [...allergens].sort(), diet: input.diet, aversions, otherAllergies };
}

/** Motivo por el que un alimento queda excluido, o null si es apto. */
export function exclusionReason(food: MatchableFood, c: PatientConstraints): string | null {
  const allergen = food.allergens.find((a) => c.excludedAllergens.includes(a));
  if (allergen) return `alérgeno: ${allergen}`;
  const other = c.otherAllergies?.find((a) => termMatchesFood(a, food));
  if (other) return `alergia: ${other}`;
  const forbidden = DIET_FORBIDDEN_ORIGINS[c.diet];
  if (forbidden?.includes(food.origin)) return `dieta ${c.diet}`;
  const aversion = c.aversions.find((a) => termMatchesFood(a, food));
  if (aversion) return `no le gusta: ${aversion}`;
  return null;
}

/** Las exclusiones por gusto no son de salud: avisan pero no bloquean la aprobación. */
export function isTasteReason(reason: string): boolean {
  return reason.startsWith("no le gusta");
}

export function allowedFoods<T extends MatchableFood>(foods: T[], c: PatientConstraints): T[] {
  return foods.filter((f) => exclusionReason(f, c) === null);
}

/** Alimentos de un plan ya creado que hoy no son aptos (p. ej. alergia añadida después de aprobarlo). */
export function unsafeFoodsIn<T extends MatchableFood>(
  foods: T[],
  c: PatientConstraints,
  only: "seguridad" | "todo" = "seguridad",
): Array<{ food: T; reason: string }> {
  const seen = new Set<string>();
  const out: Array<{ food: T; reason: string }> = [];
  for (const f of foods) {
    const reason = exclusionReason(f, c);
    if (!reason || seen.has(f.name)) continue;
    // Con «seguridad», solo lo que afecta a la salud (alergias, intolerancias, dieta); no los gustos.
    if (only === "seguridad" && isTasteReason(reason)) continue;
    seen.add(f.name);
    out.push({ food: f, reason });
  }
  return out;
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

// ── Coherencia título ↔ ingredientes ────────────────────────────────────────
// La IA a veces titula «Quinoa con tofu» y no incluye el tofu (o se quita por
// seguridad). El título nunca debe nombrar un alimento que no está en la lista.

/** Primeras palabras genéricas que no identifican un alimento por sí solas. */
const GENERIC_FIRST_WORDS = new Set(["aceite", "bebida", "salsa", "harina", "crema", "pan", "zumo", "caldo", "copos", "pasta", "queso", "carne", "pescado", "leche", "yogur"]);

/** Genéricos que, solos, nombran un alimento concreto («tostadas con queso» exige queso). */
const GENERIC_ROOTS_OK = new Set(["pan", "zumo", "queso", "leche", "yogur"]);

function foodKeywords(name: string): string[] {
  const words = normalize(name.replace(/\(.*?\)/g, " ")).split(/[^a-z0-9ñ]+/).filter(Boolean);
  if (!words.length) return [];
  // «Tofu firme» → tofu · «Yogur natural» → yogur natural + yogur · «Bebida de soja» → bebida de soja
  if (GENERIC_FIRST_WORDS.has(words[0])) {
    const full = words.slice(0, words[1] === "de" ? 3 : 2).join(" ");
    return [...(full.includes(" ") ? [full] : []), ...(GENERIC_ROOTS_OK.has(words[0]) ? [words[0]] : [])];
  }
  return words[0].length >= 4 ? [words[0]] : [];
}

function mentions(text: string, keyword: string): boolean {
  // Admite plural sencillo: «huevo» encuentra «huevos», «nuez» no se intenta.
  return new RegExp(`(^|[^a-z0-9ñ])${keyword.replace(/\s+/g, "\\s+")}(e?s)?($|[^a-z0-9ñ])`).test(text);
}

/**
 * Alimentos del catálogo que el título nombra pero que no están en la comida.
 * Solo se comparan palabras que identifican un alimento («tofu», «kiwi», «yogur vegetal»).
 */
export function titleMissingFoods(title: string, items: Array<{ food: { name: string } }>, catalog: Array<{ name: string }>): string[] {
  const t = normalize(title);
  const present = items.map((i) => normalize(i.food.name));
  const missing = new Set<string>();
  for (const f of catalog) {
    for (const k of foodKeywords(f.name)) {
      if (!mentions(t, k)) continue;
      if (!present.some((p) => mentions(p, k))) missing.add(k);
    }
  }
  return [...missing];
}

function shortName(name: string): string {
  return name.replace(/\s*\(.*?\)\s*/g, " ").trim();
}

/** Título honesto a partir de los ingredientes reales: «Quinoa con calabacín y pimiento rojo». */
export function titleFromItems(items: Array<{ food: { name: string; category: string; kcal?: number | string }; grams: number }>, fallback: string): string {
  // Orden por energía aportada: la base del plato (quinoa, arroz, legumbre) va primero.
  const weight = (i: (typeof items)[number]) => (i.food.kcal != null ? (Number(i.food.kcal) * i.grams) / 100 : i.grams);
  const main = items.filter((i) => !["grasas", "condimentos", "bebidas"].includes(i.food.category)).sort((a, b) => weight(b) - weight(a));
  const nonFruit = main.filter((i) => i.food.category !== "frutas");
  const picked = (nonFruit.length >= 2 ? nonFruit : [...nonFruit, ...main.filter((i) => i.food.category === "frutas")]).slice(0, 3);
  if (!picked.length) return fallback;
  const names = picked.map((i, idx) => (idx === 0 ? shortName(i.food.name) : shortName(i.food.name).toLowerCase()));
  if (names.length === 1) return names[0];
  const rest = names.slice(1);
  return `${names[0]} con ${rest.length > 1 ? `${rest.slice(0, -1).join(", ")} y ${rest[rest.length - 1]}` : rest[0]}`;
}

/**
 * Sustituto para un alimento que el paciente no puede o no quiere tomar: de la misma categoría,
 * apto para él y con el reparto de macronutrientes más parecido. Los gramos se ajustan para
 * aportar la misma energía (entre la mitad y el doble). Devuelve null si no hay ninguno.
 */
export function substituteFood<T extends PlanFood>(
  food: PlanFood,
  grams: number,
  catalog: T[],
  c: PatientConstraints,
  avoid: Set<string> = new Set(),
): { food: T; grams: number } | null {
  const profile = (x: PlanFood) => {
    const k = Math.max(1, Number(x.kcal));
    return [(Number(x.protein_g) * 4) / k, (Number(x.carbs_g) * 4) / k, (Number(x.fat_g) * 9) / k];
  };
  const target = profile(food);
  const candidates = allowedFoods(
    catalog.filter((x) => x.category === food.category && x.name !== food.name && !avoid.has(x.name)),
    c,
  );
  if (!candidates.length) return null;
  const score = (x: T) => {
    const p = profile(x);
    return Math.abs(p[0] - target[0]) + Math.abs(p[1] - target[1]) + Math.abs(p[2] - target[2]) + Math.abs(Number(x.kcal) - Number(food.kcal)) / 1000;
  };
  const best = [...candidates].sort((a, b) => score(a) - score(b) || a.name.localeCompare(b.name, "es"))[0];
  const ratio = Number(best.kcal) > 5 && Number(food.kcal) > 5 ? Math.min(2, Math.max(0.5, Number(food.kcal) / Number(best.kcal))) : 1;
  return { food: best, grams: roundGrams(grams * ratio) };
}
