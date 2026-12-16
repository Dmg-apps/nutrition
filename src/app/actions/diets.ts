"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { z } from "zod";
import { AiNotConfiguredError, AiUnavailableError } from "@/lib/ai/gemini";
import { requireNutritionist } from "@/lib/auth";
import { buildConstraints, exclusionReason, substituteFood, titleFromItems, titleMissingFoods, type PlanFood } from "@/lib/diet/plan";
import { describeSafetyIssues, loadPatientConstraints, planSafetyIssues } from "@/lib/diet/patient-constraints";
import { emptyPlan, generateWithAi, type GeneratedMeal, type GenerationParams, type RecipeForPlan } from "@/lib/diet/generate";
import { ageInYears } from "@/lib/nutrition/anthropometry";
import { calculateRequirements, UnsupportedPatientError } from "@/lib/nutrition/requirements";
import { eatingHours } from "@/lib/nutrition/schedule";
import type { BmrFormula, GoalKey, PregnancyStatus } from "@/lib/nutrition/types";
import { FOOD_COMPOSITION_COLUMNS } from "@/lib/recipes/constants";
import { GOAL_OPTIONS } from "@/lib/patients/constants";
import type { FemaleHealth } from "@/lib/patients/schema";
import { createClient } from "@/lib/supabase/server";
import { fieldErrorsFrom, optionalNumber, type ActionState } from "@/lib/validation";
import type { Json } from "@/lib/supabase/database.types";
import { parseFixedMeals, type ResolvedFixedMeal } from "@/lib/diet/fixed-meals";

const uuid = z.uuid();

const generateSchema = z.object({
  patient_id: z.uuid("Selecciona un paciente"),
  mode: z.enum(["ia", "manual"]),
  days: z.coerce.number().int().min(1).max(31),
  meals: z.coerce.number().int().min(1).max(6),
  goal: z.enum(GOAL_OPTIONS.map((g) => g.value) as [GoalKey, ...GoalKey[]]),
  formula: z.enum(["mifflin_st_jeor", "harris_benedict", "katch_mcardle"]),
  kcal: optionalNumber(800, 6000, "Calorías"),
  protein_g_kg: optionalNumber(0.6, 3, "Proteína"),
  fat_pct: optionalNumber(15, 75, "Grasas"),
  source: z.enum(["mixto", "recetario", "alimentos"]),
  budget: z.enum(["", "bajo", "medio", "alto"]).default(""),
  cooking_time: z.enum(["", "15", "30", "60"]).default(""),
  start_date: z.union([z.iso.date(), z.literal("")]).default(""),
});

const STAGE_TEXT = (fh: Partial<FemaleHealth>, sex: string): string => {
  if (sex !== "female") return "no aplica";
  if (fh.pregnant) return `embarazo, semana ${fh.pregnancy_week}`;
  if (fh.lactating) return "lactancia";
  if (fh.menopause_status === "menopausia") return "menopausia";
  if (fh.menopause_status === "perimenopausia") return "perimenopausia";
  return "edad fértil";
};

export async function generatePlan(_prev: ActionState, formData: FormData): Promise<ActionState> {
  await requireNutritionist();
  const parsed = generateSchema.safeParse(Object.fromEntries(formData));
  if (!parsed.success) return { ok: false, message: "Revisa los campos marcados.", fieldErrors: fieldErrorsFrom(parsed.error) };
  const p = parsed.data;
  const supabase = await createClient();

  const [{ data: patient }, { data: lastMeasures }, { data: prefs }] = await Promise.all([
    supabase.from("patients").select("*").eq("id", p.patient_id).maybeSingle(),
    supabase.from("measurements").select("weight_kg, height_cm, body_fat_pct, measured_at").eq("patient_id", p.patient_id).order("measured_at", { ascending: false }).limit(20),
    supabase.from("patient_preferences").select("allergies, intolerances, dislikes, likes, allergies_other").eq("patient_id", p.patient_id).maybeSingle(),
  ]);
  if (!patient) return { ok: false, message: "Paciente no encontrado." };

  const weight = lastMeasures?.find((m) => m.weight_kg != null)?.weight_kg;
  const height = lastMeasures?.find((m) => m.height_cm != null)?.height_cm;
  const fat = lastMeasures?.find((m) => m.body_fat_pct != null)?.body_fat_pct ?? null;
  if (weight == null || height == null) {
    return { ok: false, message: "El paciente necesita al menos una medición con peso y altura para calcular sus requerimientos." };
  }
  const age = ageInYears(patient.birth_date);
  const fh = (patient.female_health ?? {}) as Partial<FemaleHealth>;
  const pregnancy: PregnancyStatus =
    fh.pregnant && fh.pregnancy_week ? { kind: "pregnant", week: fh.pregnancy_week } : fh.lactating ? { kind: "lactating", monthsPostpartum: fh.lactation_months ?? 0 } : { kind: "none" };

  let requirements;
  try {
    requirements = calculateRequirements({
      sex: patient.sex,
      ageYears: age,
      weightKg: Number(weight),
      heightCm: Number(height),
      bodyFatPct: fat == null ? null : Number(fat),
      activityLevel: patient.activity_level,
      formula: p.formula as BmrFormula,
      goal: p.goal,
      pregnancy,
      athlete: patient.is_athlete && patient.training_hours_per_week ? { trainingHoursPerWeek: Number(patient.training_hours_per_week) } : null,
      ketogenic: patient.diet_type === "keto",
      overrides: { targetKcal: p.kcal ?? undefined, proteinGPerKg: p.protein_g_kg ?? undefined, fatPct: p.fat_pct ?? undefined },
    });
  } catch (e) {
    return { ok: false, message: e instanceof UnsupportedPatientError || e instanceof RangeError ? e.message : "No se pudieron calcular los requerimientos." };
  }

  const fasting = patient.fasting_enabled && patient.eating_window_start && patient.eating_window_end;
  const params: GenerationParams = {
    days: p.days,
    meals: fasting ? Math.min(p.meals, patient.fasting_meals ?? p.meals) : p.meals,
    source: p.source,
    budget: p.budget,
    cookingTime: p.cooking_time,
    fasting: !!fasting,
    window: fasting ? { start: patient.eating_window_start!.slice(0, 5), end: patient.eating_window_end!.slice(0, 5) } : { start: "08:00", end: "21:30" },
  };

  const constraints = buildConstraints({
    diet: patient.diet_type,
    allergies: patient.allergies,
    intolerances: patient.intolerances,
    aversions: patient.aversions,
    allergiesOther: patient.allergies_other,
    declared: prefs ? { allergies: prefs.allergies, intolerances: prefs.intolerances, dislikes: prefs.dislikes, allergiesOther: prefs.allergies_other } : null,
  });

  // Comidas fijas de la ficha, con la composición actual de cada alimento.
  const fixedRaw = parseFixedMeals(patient.fixed_meals);
  let fixedMeals: ResolvedFixedMeal[] = [];
  if (fixedRaw.length) {
    const ids = [...new Set(fixedRaw.flatMap((m) => m.items.map((i) => i.food_id)))];
    const { data: fixedFoods } = await supabase.from("foods").select(FOOD_COMPOSITION_COLUMNS).in("id", ids);
    const byId = new Map(((fixedFoods ?? []) as unknown as PlanFood[]).map((f) => [f.id, f]));
    fixedMeals = fixedRaw.map((m) => ({
      slot: m.slot,
      title: m.title,
      exact: m.exact,
      items: m.items.flatMap((i) => {
        const food = byId.get(i.food_id);
        return food ? [{ food, grams: i.grams }] : [];
      }),
    }));
  }

  let meals: GeneratedMeal[];
  let recommendations: Json = {};
  let warnings: string[] = [];
  let aiModel: string | null = null;

  if (p.mode === "ia") {
    const [{ data: foodRows }, { data: recipeRows }] = await Promise.all([
      supabase.from("foods").select(FOOD_COMPOSITION_COLUMNS).order("name"),
      p.source === "alimentos"
        ? Promise.resolve({ data: [] as never[] })
        : supabase.from("recipes").select(`id, name, meal_types, servings, prep_minutes, recipe_ingredients(grams, food:foods(${FOOD_COMPOSITION_COLUMNS}))`),
    ]);
    const { data: labRows } = await supabase
      .from("lab_results")
      .select("biomarker, status, value_num, unit, lab_reports!inner(status, report_date, created_at)")
      .eq("patient_id", patient.id)
      .eq("lab_reports.status", "confirmado")
      .in("status", ["bajo", "alto"])
      .limit(40);
    const labFindings = [...new Map((labRows ?? []).map((r) => [r.biomarker.toLowerCase(), `${r.biomarker}: ${r.status}${r.value_num !== null ? ` (${r.value_num} ${r.unit ?? ""})` : ""}`])).values()].slice(0, 15);
    const recipes: RecipeForPlan[] = ((recipeRows ?? []) as unknown as Array<RecipeForPlan & { recipe_ingredients: RecipeForPlan["ingredients"] }>).map((r) => ({
      ...r,
      ingredients: r.recipe_ingredients,
    }));
    try {
      const result = await generateWithAi({
        profile: {
          age,
          sex: patient.sex,
          stage: STAGE_TEXT(fh, patient.sex),
          goals: patient.goals,
          activity: patient.activity_level,
          diet: patient.diet_type,
          likes: prefs?.likes ?? [],
          medicalNotes: [patient.medication ? "toma medicación (revisar interacciones)" : "", patient.medical_history ? "tiene antecedentes clínicos" : ""].filter(Boolean),
          athlete: patient.is_athlete ? `${patient.sport ?? "deporte"}, ${patient.training_hours_per_week ?? "?"} h/semana` : null,
          labFindings,
        },
        requirements,
        params,
        foods: (foodRows ?? []) as unknown as PlanFood[],
        recipes,
        constraints,
        fixedMeals,
      });
      meals = result.meals;
      recommendations = result.recommendations as unknown as Json;
      warnings = result.warnings;
      aiModel = result.model;
    } catch (e) {
      if (e instanceof AiNotConfiguredError) return { ok: false, message: `${e.message} Mientras tanto puedes crear el plan sin IA.` };
      if (e instanceof AiUnavailableError) return { ok: false, message: e.message };
      return { ok: false, message: e instanceof Error ? e.message : "No se pudo generar el plan." };
    }
  } else {
    const empty = emptyPlan(requirements, params, fixedMeals, constraints);
    meals = empty.meals;
    warnings = empty.warnings;
  }

  if (fasting) {
    warnings.unshift(`Ayuno intermitente: comidas dentro de ${params.window.start}–${params.window.end} (${eatingHours(params.window.start, params.window.end)} h).`);
  }

  const { data: plan, error } = await supabase
    .from("diet_plans")
    .insert({
      patient_id: patient.id,
      clinic_id: "00000000-0000-0000-0000-000000000000",
      title: `Plan ${p.days === 7 ? "semanal" : p.days === 15 ? "quincenal" : p.days === 30 ? "mensual" : p.days === 1 ? "de 1 día" : `de ${p.days} días`} · ${patient.first_name}`,
      start_date: p.start_date || null,
      days: params.days,
      meals_per_day: params.meals,
      params: { ...p, window: params.window, fasting: params.fasting } as unknown as Record<string, Json>,
      requirements: requirements as unknown as Record<string, Json>,
      recommendations: recommendations as Record<string, Json>,
      warnings,
      generator: p.mode,
      ai_model: aiModel,
    })
    .select("id")
    .single();
  if (error || !plan) return { ok: false, message: "No se pudo guardar el plan." };

  const { error: contentError } = await supabase.rpc("save_diet_plan_content", {
    p_plan: plan.id,
    p_meals: serializeMeals(meals) as unknown as Json,
  });
  if (contentError) {
    await supabase.from("diet_plans").delete().eq("id", plan.id);
    return { ok: false, message: "No se pudo guardar el contenido del plan." };
  }
  revalidatePath("/dietas");
  revalidatePath(`/pacientes/${patient.id}`);
  redirect(`/dietas/${plan.id}?nuevo=1`);
}

function serializeMeals(meals: GeneratedMeal[]) {
  return meals.map((m) => ({
    day_index: m.day_index,
    slot: m.slot,
    meal_time: m.meal_time,
    title: m.title,
    recipe_id: m.recipe_id ?? "",
    target_kcal: m.target_kcal,
    items: m.items.map((i) => ({ food_id: i.food.id, grams: i.grams, note: i.note ?? "" })),
  }));
}

// ---------------------------------------------------------------------------
// Edición, aprobación y versiones
// ---------------------------------------------------------------------------
const contentSchema = z.object({
  meals: z
    .array(
      z.object({
        day_index: z.number().int().min(0).max(30),
        slot: z.enum(["desayuno", "media_manana", "comida", "merienda", "cena", "recena"]),
        meal_time: z.string().regex(/^\d{2}:\d{2}$/).or(z.literal("")),
        title: z.string().max(160),
        recipe_id: z.string().max(40),
        target_kcal: z.number().nullable(),
        items: z.array(z.object({ food_id: z.uuid(), grams: z.number().gt(0).max(3000), note: z.string().max(120) })).max(40),
      }),
    )
    .max(31 * 6),
  recommendations: z.object({
    hidratacion: z.string().max(1000),
    habitos: z.array(z.string().max(300)).max(15),
    organizacion: z.array(z.string().max(300)).max(15),
    suplementacion: z.array(z.object({ nombre: z.string().max(120), motivo: z.string().max(300) })).max(8),
    observaciones: z.string().max(1500),
  }),
});

export async function savePlanContent(planId: string, payload: unknown): Promise<ActionState> {
  await requireNutritionist();
  if (!uuid.safeParse(planId).success) return { ok: false, message: "Plan no válido" };
  const parsed = contentSchema.safeParse(payload);
  if (!parsed.success) return { ok: false, message: "Hay cantidades u horas no válidas en el plan." };
  const supabase = await createClient();
  const { error } = await supabase.rpc("save_diet_plan_content", {
    p_plan: planId,
    p_meals: parsed.data.meals as unknown as Json,
    p_recommendations: parsed.data.recommendations as unknown as Json,
  });
  if (error) {
    return { ok: false, message: error.message.includes("aprobado") ? "El plan está aprobado: crea una nueva versión para modificarlo." : "No se pudo guardar." };
  }
  revalidatePath(`/dietas/${planId}`);
  return { ok: true, message: "Cambios guardados." };
}

export async function approvePlan(planId: string): Promise<ActionState> {
  await requireNutritionist();
  if (!uuid.safeParse(planId).success) return { ok: false, message: "Plan no válido" };
  const supabase = await createClient();
  const { data: plan } = await supabase.from("diet_plans").select("patient_id, status").eq("id", planId).maybeSingle();
  if (!plan) return { ok: false, message: "Plan no encontrado." };
  const { count } = await supabase.from("diet_plan_items").select("id", { count: "exact", head: true }).eq("plan_id", planId);
  if (!count) return { ok: false, message: "El plan está vacío: añade alimentos antes de aprobarlo." };
  // Seguridad: nunca se aprueba un plan con alimentos que hoy no son aptos para el paciente.
  const issues = await planSafetyIssues(supabase, planId, plan.patient_id);
  const unsafe = issues.filter((i) => !i.taste);
  if (unsafe.length) {
    return { ok: false, message: `No se puede aprobar: el plan contiene alimentos no aptos para el paciente: ${describeSafetyIssues(unsafe)}. Cámbialos (o usa «Corregir automáticamente») antes de aprobar.` };
  }
  // Archiva otros planes aprobados del paciente: solo uno vigente.
  await supabase.from("diet_plans").update({ status: "archivado" }).eq("patient_id", plan.patient_id).eq("status", "aprobado").neq("id", planId);
  const { error } = await supabase.from("diet_plans").update({ status: "aprobado" }).eq("id", planId);
  if (error) return { ok: false, message: "No se pudo aprobar." };
  revalidatePath(`/dietas/${planId}`);
  revalidatePath("/dietas");
  return { ok: true, message: "Plan aprobado. El paciente ya puede verlo en su portal." };
}

type PlanMealCopy = {
  day_index: number;
  slot: string;
  meal_time: string;
  title: string;
  recipe_id: string;
  target_kcal: number | null;
  items: Array<{ food_id: string; grams: number; note: string }>;
};

const PLAN_COPY_SELECT =
  "*, diet_plan_meals(day_index, slot, meal_time, title, recipe_id, target_kcal, position, diet_plan_items(food_id, grams, note, position))";

type SupabaseServer = Awaited<ReturnType<typeof createClient>>;
// eslint-disable-next-line @typescript-eslint/no-explicit-any
type PlanRow = any;

function mealsOf(plan: PlanRow): PlanMealCopy[] {
  return [...(plan.diet_plan_meals as PlanRow[])]
    .sort((a, b) => a.day_index - b.day_index || a.position - b.position)
    .map((m) => ({
      day_index: m.day_index,
      slot: m.slot,
      meal_time: m.meal_time?.slice(0, 5) ?? "",
      title: m.title ?? "",
      recipe_id: m.recipe_id ?? "",
      target_kcal: m.target_kcal,
      items: [...(m.diet_plan_items as PlanRow[])]
        .sort((a, b) => a.position - b.position)
        .map((i) => ({ food_id: i.food_id, grams: Number(i.grams), note: i.note ?? "" })),
    }));
}

/** Copia un plan como nueva versión en borrador y devuelve su id. */
async function insertVersion(supabase: SupabaseServer, plan: PlanRow, meals: PlanMealCopy[], warnings: string[] = []): Promise<string | null> {
  const { data: next, error } = await supabase
    .from("diet_plans")
    .insert({
      clinic_id: plan.clinic_id,
      patient_id: plan.patient_id,
      parent_id: plan.id,
      version: plan.version + 1,
      title: plan.title,
      start_date: plan.start_date,
      days: plan.days,
      meals_per_day: plan.meals_per_day,
      params: plan.params ?? {},
      requirements: plan.requirements ?? {},
      recommendations: plan.recommendations ?? {},
      warnings,
      generator: plan.generator,
      ai_model: plan.ai_model,
    })
    .select("id")
    .single();
  if (error || !next) return null;
  await supabase.rpc("save_diet_plan_content", { p_plan: next.id, p_meals: meals as unknown as Json });
  return next.id;
}

export async function createPlanVersion(planId: string): Promise<ActionState> {
  await requireNutritionist();
  if (!uuid.safeParse(planId).success) return { ok: false, message: "Plan no válido" };
  const supabase = await createClient();
  const { data: plan } = await supabase.from("diet_plans").select(PLAN_COPY_SELECT).eq("id", planId).maybeSingle();
  if (!plan) return { ok: false, message: "Plan no encontrado." };
  const nextId = await insertVersion(supabase, plan, mealsOf(plan));
  if (!nextId) return { ok: false, message: "No se pudo crear la versión." };
  revalidatePath("/dietas");
  redirect(`/dietas/${nextId}?version=1`);
}

/**
 * Sustituye automáticamente los alimentos que el paciente no puede tomar (alergias, intolerancias,
 * dieta) o que no le gustan por otros equivalentes de la misma categoría, con la misma energía.
 * En un borrador se corrige en el sitio; en un plan aprobado se crea una versión nueva en borrador
 * para que el profesional la revise y apruebe.
 */
export async function fixPlanFoods(planId: string): Promise<ActionState> {
  await requireNutritionist();
  if (!uuid.safeParse(planId).success) return { ok: false, message: "Plan no válido" };
  const supabase = await createClient();
  const { data: plan } = await supabase.from("diet_plans").select(PLAN_COPY_SELECT).eq("id", planId).maybeSingle();
  if (!plan) return { ok: false, message: "Plan no encontrado." };
  if (plan.status === "archivado") return { ok: false, message: "Este plan está archivado." };
  const constraints = await loadPatientConstraints(supabase, plan.patient_id);
  if (!constraints) return { ok: false, message: "Paciente no encontrado." };
  const { data: catalogRows } = await supabase.from("foods").select(FOOD_COMPOSITION_COLUMNS).limit(5000);
  const catalog = (catalogRows ?? []) as unknown as PlanFood[];
  const byId = new Map(catalog.map((f) => [f.id, f]));

  const meals = mealsOf(plan);
  const changes = new Map<string, string>();
  const avoid = new Set<string>();
  for (const m of meals) {
    let changed = false;
    const items: PlanMealCopy["items"] = [];
    for (const it of m.items) {
      const food = byId.get(it.food_id);
      const reason = food ? exclusionReason(food, constraints) : null;
      if (!food || !reason) {
        items.push(it);
        continue;
      }
      changed = true;
      avoid.add(food.name);
      const sub = substituteFood(food, it.grams, catalog, constraints, avoid);
      if (sub) {
        items.push({ food_id: sub.food.id, grams: sub.grams, note: it.note });
        changes.set(food.name, `${food.name} → ${sub.food.name}`);
      } else {
        changes.set(food.name, `${food.name} quitado (sin sustituto de su grupo)`);
      }
    }
    if (!changed) continue;
    // Une duplicados (el sustituto puede coincidir con otro alimento de la comida).
    const merged = new Map<string, PlanMealCopy["items"][number]>();
    for (const i of items) {
      const prev = merged.get(i.food_id);
      if (prev) prev.grams += i.grams;
      else merged.set(i.food_id, { ...i });
    }
    m.items = [...merged.values()];
    m.recipe_id = "";
    const withFood = m.items.flatMap((i) => (byId.get(i.food_id) ? [{ food: byId.get(i.food_id)!, grams: i.grams }] : []));
    if (!m.title || titleMissingFoods(m.title, withFood, catalog).length) m.title = titleFromItems(withFood, m.title || "Comida");
  }
  if (!changes.size) return { ok: true, message: "No hay nada que corregir: todos los alimentos son aptos y le gustan." };
  const summary = [...changes.values()];
  const note = `Corrección automática por la ficha del paciente: ${summary.join("; ")}.`;

  if (plan.status === "borrador") {
    const { error } = await supabase.rpc("save_diet_plan_content", { p_plan: plan.id, p_meals: meals as unknown as Json });
    if (error) return { ok: false, message: "No se pudo guardar la corrección." };
    await supabase.from("diet_plans").update({ warnings: [...(plan.warnings ?? []), note] }).eq("id", plan.id);
    revalidatePath(`/dietas/${plan.id}`);
    return { ok: true, message: `Plan corregido: ${summary.join("; ")}. Revísalo y apruébalo.` };
  }
  const nextId = await insertVersion(supabase, plan, meals, [note]);
  if (!nextId) return { ok: false, message: "No se pudo crear la versión corregida." };
  revalidatePath("/dietas");
  redirect(`/dietas/${nextId}?corregido=1`);
}

export async function deletePlan(planId: string): Promise<ActionState> {
  await requireNutritionist();
  if (!uuid.safeParse(planId).success) return { ok: false, message: "Plan no válido" };
  const supabase = await createClient();
  const { data: plan } = await supabase.from("diet_plans").select("status").eq("id", planId).maybeSingle();
  if (!plan) return { ok: false, message: "Plan no encontrado." };
  if (plan.status === "aprobado") return { ok: false, message: "Un plan aprobado no se elimina: archívalo creando una nueva versión." };
  const { error } = await supabase.from("diet_plans").delete().eq("id", planId);
  if (error) return { ok: false, message: "No se pudo eliminar." };
  revalidatePath("/dietas");
  redirect("/dietas?eliminado=1");
}

export async function updatePlanMeta(planId: string, title: string, startDate: string): Promise<ActionState> {
  await requireNutritionist();
  if (!uuid.safeParse(planId).success) return { ok: false, message: "Plan no válido" };
  const t = title.trim();
  if (t.length < 2 || t.length > 160) return { ok: false, message: "Título no válido" };
  if (startDate && !/^\d{4}-\d{2}-\d{2}$/.test(startDate)) return { ok: false, message: "Fecha no válida" };
  const supabase = await createClient();
  const { error } = await supabase.from("diet_plans").update({ title: t, start_date: startDate || null }).eq("id", planId);
  if (error) return { ok: false, message: "No se pudo guardar." };
  revalidatePath(`/dietas/${planId}`);
  return { ok: true, message: "Datos del plan guardados." };
}
