import "server-only";
import { chatJson } from "@/lib/ai/gemini";
import { totalsFor } from "@/lib/nutrition/recipes";
import { calculateRequirements } from "@/lib/nutrition/requirements";
import type { RequirementsResult } from "@/lib/nutrition/types";
import { mealPlanSkeleton, type MealSlot } from "@/lib/nutrition/schedule";
import {
  allowedFoods,
  titleFromItems,
  titleMissingFoods,
  balanceDayMacros,
  capPortions,
  deviationPct,
  mergeDuplicates,
  roundGrams,
  scaleMealToTarget,
  type PatientConstraints,
  type PlanFood,
  type PlanItem,
} from "./plan";
import { applyFixedMeals, type ResolvedFixedMeal } from "./fixed-meals";

export interface RecipeForPlan {
  id: string;
  name: string;
  meal_types: string[];
  servings: number;
  prep_minutes: number | null;
  ingredients: Array<{ food: PlanFood; grams: number }>;
}

export interface GenerationParams {
  days: number;
  meals: number;
  source: "mixto" | "recetario" | "alimentos";
  budget: "bajo" | "medio" | "alto" | "";
  cookingTime: "15" | "30" | "60" | "";
  window: { start: string; end: string };
  fasting: boolean;
}

export interface PseudonymizedProfile {
  age: number;
  sex: "female" | "male";
  stage: string;
  goals: string[];
  activity: string;
  diet: string;
  likes: string[];
  medicalNotes: string[];
  athlete: string | null;
  /** Hallazgos de analíticas CONFIRMADAS por el profesional (p. ej. "Ferritina: bajo"). */
  labFindings: string[];
}

export interface GeneratedMeal {
  day_index: number;
  slot: MealSlot;
  meal_time: string;
  title: string;
  recipe_id: string | null;
  target_kcal: number;
  items: PlanItem[];
  /** Comida fija del paciente (no se reequilibra). */
  fixed?: boolean;
}

export interface GenerationResult {
  meals: GeneratedMeal[];
  recommendations: Recommendations;
  warnings: string[];
  model: string;
}

export interface Recommendations {
  hidratacion: string;
  habitos: string[];
  organizacion: string[];
  suplementacion: Array<{ nombre: string; motivo: string }>;
  observaciones: string;
}

/** Huecos de comida para el número elegido, con su hora y kcal objetivo. */
export function skeletonFor(req: RequirementsResult, params: GenerationParams) {
  return mealPlanSkeleton(req.targetKcal, params.meals, params.window);
}

const MEAL_SLOT_TO_RECIPE_TYPES: Record<MealSlot, string[]> = {
  desayuno: ["desayuno"],
  media_manana: ["almuerzo", "snack", "merienda"],
  comida: ["comida"],
  merienda: ["merienda", "snack", "almuerzo"],
  cena: ["cena", "comida"],
  recena: ["snack", "merienda"],
};

const AI_SCHEMA = {
  type: "object",
  properties: {
    days: {
      type: "array",
      items: {
        type: "object",
        properties: {
          day: { type: "integer" },
          meals: {
            type: "array",
            items: {
              type: "object",
              properties: {
                slot: { type: "string", enum: ["desayuno", "media_manana", "comida", "merienda", "cena", "recena"] },
                title: { type: "string" },
                recipe: { type: "string", description: "Código R… de una receta permitida, o cadena vacía" },
                items: {
                  type: "array",
                  items: {
                    type: "object",
                    properties: { food: { type: "string" }, grams: { type: "number" } },
                    required: ["food", "grams"],
                  },
                },
              },
              required: ["slot", "title", "recipe", "items"],
            },
          },
        },
        required: ["day", "meals"],
      },
    },
    recommendations: {
      type: "object",
      properties: {
        hidratacion: { type: "string" },
        habitos: { type: "array", items: { type: "string" } },
        organizacion: { type: "array", items: { type: "string" } },
        suplementacion: {
          type: "array",
          items: { type: "object", properties: { nombre: { type: "string" }, motivo: { type: "string" } }, required: ["nombre", "motivo"] },
        },
        observaciones: { type: "string" },
      },
      required: ["hidratacion", "habitos", "organizacion", "suplementacion", "observaciones"],
    },
  },
  required: ["days", "recommendations"],
};

interface AiOutput {
  days: Array<{ day: number; meals: Array<{ slot: MealSlot; title: string; recipe: string; items: Array<{ food: string; grams: number }> }> }>;
  recommendations: Recommendations;
}

const r1 = (n: number) => Math.round(n * 10) / 10;

export async function generateWithAi(input: {
  profile: PseudonymizedProfile;
  requirements: RequirementsResult;
  params: GenerationParams;
  foods: PlanFood[];
  recipes: RecipeForPlan[];
  constraints: PatientConstraints;
  fixedMeals?: ResolvedFixedMeal[];
}): Promise<GenerationResult> {
  const { profile, requirements: req, params, constraints } = input;
  const prepared = applyFixedMeals(skeletonFor(req, params), input.fixedMeals ?? [], constraints, req.targetKcal);
  const warnings: string[] = [...prepared.warnings];
  const skeleton = prepared.skeleton;
  const fixedBySlot = prepared.fixed;
  const aiSkeleton = skeleton.filter((s) => !fixedBySlot.has(s.slot));

  // 1. Candidatos seguros (filtro determinista ANTES de la IA)
  const foods = allowedFoods(input.foods, constraints);
  const recipes =
    params.source === "alimentos"
      ? []
      : input.recipes.filter((r) => r.ingredients.length > 0 && r.ingredients.every((i) => allowedFoods([i.food], constraints).length === 1));
  if (params.source === "recetario" && recipes.length === 0) {
    throw new Error("No hay recetas del recetario aptas para este paciente (alergias, dieta o aversiones).");
  }
  const foodCode = new Map(foods.map((f, i) => [`F${i + 1}`, f]));
  const recipeCode = new Map(recipes.map((r, i) => [`R${i + 1}`, r]));

  const foodsTable = [...foodCode.entries()]
    .map(([c, f]) => `${c}|${f.name}|${Math.round(Number(f.kcal))}|${r1(Number(f.protein_g))}|${r1(Number(f.carbs_g))}|${r1(Number(f.fat_g))}`)
    .join("\n");
  const recipesTable = [...recipeCode.entries()]
    .map(([c, r]) => {
      const t = totalsFor(r.ingredients.map((i) => ({ grams: Number(i.grams) / r.servings, food: i.food })));
      return `${c}|${r.name}|${r.meal_types.join("/") || "-"}|${Math.round(t.kcal)} kcal/ración|${r.prep_minutes ?? "?"} min`;
    })
    .join("\n");

  const system = [
    "Eres un asistente de un dietista-nutricionista colegiado en España. Propones borradores de menús que el profesional revisará y aprobará.",
    "Reglas estrictas:",
    "- Usa EXCLUSIVAMENTE los códigos de alimentos (F…) y recetas (R…) de las listas. Nunca inventes alimentos ni códigos.",
    "- Respeta los huecos de comida indicados (slot) y sus kcal aproximadas. Las cantidades se reajustarán después; propón raciones realistas en gramos (peso en crudo salvo que el alimento diga «cocido»).",
    "- Cocina mediterránea/española, variada entre días, sin repetir el mismo plato principal en días consecutivos.",
    params.source === "recetario" ? "- Usa SOLO recetas (campo recipe) en comidas principales; si un hueco no tiene receta apta, compón con alimentos." : "",
    params.source === "mixto" ? "- Combina recetas del recetario (preferentes cuando encajen) con platos compuestos de alimentos." : "",
    "- Si usas una receta, deja items vacío o añade solo acompañamientos.",
    "- El título del plato SOLO puede nombrar alimentos que estén en items (o en la receta usada). Todo ingrediente del plato va en items con su cantidad: si el título dice «con tofu», el tofu tiene que estar en items. Si un alimento no está en la lista de permitidos, no lo nombres.",
    "- La suplementación solo si está justificada por el perfil (p. ej. B12 en dieta vegana, ácido fólico en embarazo) e indica siempre que debe valorarla el profesional. No diagnostiques.",
    "- Escribe en español de España, tono profesional y cercano.",
  ]
    .filter(Boolean)
    .join("\n");

  const buildUser = (chunkDays: number, chunkIndex: number, chunks: number, previousTitles: string[]) => [
    "PERFIL (seudonimizado):",
    JSON.stringify(profile),
    "REQUERIMIENTOS DIARIOS (calculados por el motor, no los cambies):",
    JSON.stringify({ kcal: req.targetKcal, proteinas_g: req.proteinG, hidratos_g: req.carbsG, grasas_g: req.fatG, fibra_g: req.fiberG, agua_l: req.waterL }),
    chunks > 1 ? `BLOQUE ${chunkIndex + 1} DE ${chunks} de un plan de ${params.days} días.` : "",
    `HUECOS POR DÍA (${chunkDays} días):`,
    JSON.stringify(aiSkeleton.map((s) => ({ slot: s.slot, hora: s.time, kcal: s.kcal }))),
    fixedBySlot.size
      ? `COMIDAS FIJAS (decididas por el profesional, se repiten todos los días; NO las propongas, pero tenlas en cuenta para variar y complementar el resto): ${[...fixedBySlot.values()]
          .map((m) => `${m.slot}: ${m.title} (${m.items.map((i) => i.food.name).join(", ")})`)
          .join("; ")}.`
      : "",
    params.fasting ? `AYUNO INTERMITENTE: todas las comidas dentro de ${params.window.start}–${params.window.end}.` : "",
    params.budget ? `PRESUPUESTO: ${params.budget}.` : "",
    params.cookingTime ? `TIEMPO MÁXIMO DE COCINA POR COMIDA: ${params.cookingTime} min.` : "",
    profile.likes.length ? `PREFERENCIAS DEL PACIENTE (incluir cuando sea posible): ${profile.likes.join(", ")}.` : "",
    profile.labFindings.length
      ? `ANALÍTICA CONFIRMADA (valores fuera de rango; orienta la elección de alimentos y las recomendaciones, sin diagnosticar): ${profile.labFindings.join("; ")}.`
      : "",
    "ALIMENTOS PERMITIDOS (código|nombre|kcal|prot|hidr|grasas por 100 g):",
    foodsTable,
    recipes.length ? "RECETAS PERMITIDAS (código|nombre|momentos|energía|tiempo):" : "",
    recipesTable,
    previousTitles.length
      ? `PLATOS YA USADOS EN BLOQUES ANTERIORES (no los repitas salvo que sea imprescindible; busca variedad real): ${previousTitles.join("; ")}.`
      : "",
    aiSkeleton.length
      ? `Devuelve days con day = 1..${chunkDays} y, en cada uno, exactamente estos slots: ${aiSkeleton.map((s) => s.slot).join(", ")}.`
      : "Todas las comidas son fijas: devuelve days como lista vacía y rellena solo recommendations.",
  ]
    .filter(Boolean)
    .join("\n");

  // Planes largos (15 días, 1 mes): la IA trabaja por bloques de hasta 7 días,
  // en orden, recibiendo los platos ya usados para no repetirlos.
  const CHUNK = 7;
  const chunks = aiSkeleton.length ? Math.ceil(params.days / CHUNK) : 1;
  const data: AiOutput = { days: [], recommendations: undefined as unknown as Recommendations };
  let model = "";
  for (let c = 0; c < chunks; c++) {
    const chunkDays = aiSkeleton.length ? Math.min(CHUNK, params.days - c * CHUNK) : 0;
    const previousTitles = [...new Set(data.days.flatMap((d) => d.meals.map((m) => m.title)).filter(Boolean))].slice(-80);
    const res = await chatJson<AiOutput>({
      system,
      user: buildUser(chunkDays, c, chunks, previousTitles),
      schema: AI_SCHEMA,
      schemaName: "plan_nutricional",
      temperature: 0.6,
      timeoutMs: 45_000,
    });
    model = res.model;
    if (c === 0) data.recommendations = res.data.recommendations;
    for (let i = 0; i < chunkDays; i++) {
      const day = res.data.days?.find((x) => x.day === i + 1) ?? res.data.days?.[i];
      data.days.push({ day: c * CHUNK + i + 1, meals: day?.meals ?? [] });
    }
  }

  // 2. Post-proceso determinista y validación
  const meals: GeneratedMeal[] = [];
  let unknownCodes = 0;
  for (let d = 0; d < params.days; d++) {
    const aiDay = data.days.find((x) => x.day === d + 1);
    for (const slot of skeleton) {
      const fixed = fixedBySlot.get(slot.slot);
      if (fixed) {
        // Comida fija: mismos alimentos todos los días; cantidades exactas o ajustadas a las kcal del hueco.
        const items = fixed.items.map((i) => ({ ...i }));
        meals.push({
          day_index: d,
          slot: slot.slot,
          meal_time: slot.time,
          title: fixed.title,
          recipe_id: null,
          target_kcal: slot.kcal,
          items: fixed.exact ? items : scaleMealToTarget(items, slot.kcal).items,
          fixed: true,
        });
        continue;
      }
      const aiMeal = aiDay?.meals?.find((m) => m.slot === slot.slot);
      let items: PlanItem[] = [];
      let recipeId: string | null = null;
      let title = aiMeal?.title?.slice(0, 160) ?? "";
      const recipe = aiMeal?.recipe ? recipeCode.get(aiMeal.recipe.trim()) : undefined;
      if (aiMeal?.recipe && !recipe) unknownCodes++;
      if (recipe) {
        recipeId = recipe.id;
        title = title || recipe.name;
        items = recipe.ingredients.map((i) => ({ food: i.food, grams: Number(i.grams) / recipe.servings }));
        if (!MEAL_SLOT_TO_RECIPE_TYPES[slot.slot].some((t) => recipe.meal_types.includes(t)) && recipe.meal_types.length) {
          warnings.push(`Día ${d + 1}, ${slot.label}: la receta «${recipe.name}» no está marcada para este momento del día.`);
        }
      }
      for (const it of aiMeal?.items ?? []) {
        const food = foodCode.get(String(it.food).trim());
        if (!food) {
          unknownCodes++;
          continue;
        }
        const grams = Number(it.grams);
        if (grams > 0 && grams <= 1500) items.push({ food, grams });
      }
      // Defensa en profundidad: nunca debe pasar un alimento excluido.
      items = mergeDuplicates(items.filter((i) => allowedFoods([i.food], constraints).length === 1));
      if (items.length === 0) {
        warnings.push(`Día ${d + 1}, ${slot.label}: la IA no propuso alimentos válidos. Complétala manualmente.`);
      }
      const scaled = scaleMealToTarget(items, slot.kcal);
      if (items.length && (scaled.factor === 2 || scaled.factor === 0.5)) {
        warnings.push(`Día ${d + 1}, ${slot.label}: las raciones propuestas estaban muy lejos del objetivo; revisa las cantidades.`);
      }
      meals.push({
        day_index: d,
        slot: slot.slot,
        meal_time: slot.time,
        title: title || slot.label,
        recipe_id: recipeId,
        target_kcal: slot.kcal,
        items: scaled.items,
      });
    }
    // Equilibrio de macronutrientes del día + topes de ración + redondeo.
    // Las comidas fijas no se tocan: se descuenta su aporte de los objetivos.
    const dayMeals = meals.filter((m) => m.day_index === d && !m.fixed);
    const fixedTotals = totalsFor(meals.filter((m) => m.day_index === d && m.fixed).flatMap((m) => m.items));
    const balanced = balanceDayMacros(
      dayMeals.map((m) => m.items),
      {
        proteinG: Math.max(0, req.proteinG - fixedTotals.protein_g),
        carbsG: Math.max(0, req.carbsG - fixedTotals.carbs_g),
        fatG: Math.max(0, req.fatG - fixedTotals.fat_g),
      },
    );
    dayMeals.forEach((m, idx) => {
      // Ajuste suave del reparto por comida (±15 %) sin deshacer el equilibrio diario.
      const items = balanced.meals[idx];
      const kcal = totalsFor(items).kcal;
      const f = kcal > 0 ? Math.min(1.15, Math.max(0.85, m.target_kcal / kcal)) : 1;
      m.items = capPortions(items.map((i) => ({ ...i, grams: i.grams * f }))).map((i) => ({ ...i, grams: roundGrams(i.grams) }));
    });
    const dayItems = meals.filter((m) => m.day_index === d).flatMap((m) => m.items);
    const t = totalsFor(dayItems);
    const kcalDev = deviationPct(t.kcal, req.targetKcal);
    const protDev = deviationPct(t.protein_g, req.proteinG);
    if (Math.abs(kcalDev) > 7) warnings.push(`Día ${d + 1}: energía ${Math.round(t.kcal)} kcal (${kcalDev > 0 ? "+" : ""}${kcalDev} % sobre el objetivo).`);
    if (protDev < -10) warnings.push(`Día ${d + 1}: proteína ${Math.round(t.protein_g)} g (${protDev} % respecto al objetivo).`);
  }
  // Coherencia: el título nunca nombra un alimento que no está en la comida
  // (la IA lo olvidó o se quitó por seguridad). Se rehace con los ingredientes reales.
  let retitled = 0;
  for (const m of meals) {
    if (m.fixed || !m.items.length) continue;
    const missing = titleMissingFoods(m.title, m.items, input.foods);
    if (missing.length) {
      m.title = titleFromItems(m.items, m.title).slice(0, 160);
      retitled++;
    }
  }
  if (retitled) warnings.push(`Se cambió el nombre de ${retitled} ${retitled === 1 ? "plato" : "platos"} porque nombraban alimentos que no estaban en la lista de ingredientes.`);
  if (unknownCodes) warnings.push(`Se descartaron ${unknownCodes} elementos con códigos no válidos devueltos por la IA.`);

  const rec = data.recommendations ?? ({} as Recommendations);
  return {
    meals,
    warnings,
    model,
    recommendations: {
      hidratacion: String(rec.hidratacion ?? "").slice(0, 1000),
      habitos: (rec.habitos ?? []).slice(0, 10).map((s) => String(s).slice(0, 300)),
      organizacion: (rec.organizacion ?? []).slice(0, 10).map((s) => String(s).slice(0, 300)),
      suplementacion: (rec.suplementacion ?? []).slice(0, 6).map((s) => ({ nombre: String(s.nombre).slice(0, 120), motivo: String(s.motivo).slice(0, 300) })),
      observaciones: String(rec.observaciones ?? "").slice(0, 1500),
    },
  };
}

/** Plan vacío con la estructura de comidas (sin IA). */
export function emptyPlan(
  req: RequirementsResult,
  params: GenerationParams,
  fixedMeals: ResolvedFixedMeal[] = [],
  constraints: PatientConstraints = { excludedAllergens: [], diet: "omnivora", aversions: [] },
): { meals: GeneratedMeal[]; warnings: string[] } {
  const { skeleton, fixed, warnings } = applyFixedMeals(skeletonFor(req, params), fixedMeals, constraints, req.targetKcal);
  const meals = Array.from({ length: params.days }, (_, d) =>
    skeleton.map((s): GeneratedMeal => {
      const f = fixed.get(s.slot);
      if (!f) return { day_index: d, slot: s.slot, meal_time: s.time, title: s.label, recipe_id: null, target_kcal: s.kcal, items: [] };
      const items = f.items.map((i) => ({ ...i }));
      return { day_index: d, slot: s.slot, meal_time: s.time, title: f.title, recipe_id: null, target_kcal: s.kcal, items: f.exact ? items : scaleMealToTarget(items, s.kcal).items, fixed: true };
    }),
  ).flat();
  return { meals, warnings };
}

export { calculateRequirements };
