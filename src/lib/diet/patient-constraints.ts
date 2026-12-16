import "server-only";
import type { SupabaseClient } from "@supabase/supabase-js";
import type { Database } from "@/lib/supabase/database.types";
import { buildConstraints, isTasteReason, unsafeFoodsIn, type PatientConstraints, type PlanFood } from "./plan";

type Client = SupabaseClient<Database>;

/**
 * Restricciones vigentes del paciente: su ficha MÁS lo que él mismo declaró en el
 * portal (aunque el nutricionista aún no lo haya revisado). Ante la duda, se excluye.
 * Pasa por RLS: el nutricionista ve a sus pacientes y el paciente solo a sí mismo.
 */
export async function loadPatientConstraints(supabase: Client, patientId: string): Promise<PatientConstraints | null> {
  const [{ data: patient }, { data: prefs }] = await Promise.all([
    supabase.from("patients").select("diet_type, allergies, intolerances, aversions, allergies_other").eq("id", patientId).maybeSingle(),
    supabase.from("patient_preferences").select("allergies, intolerances, dislikes, allergies_other").eq("patient_id", patientId).maybeSingle(),
  ]);
  if (!patient) return null;
  return buildConstraints({
    diet: patient.diet_type,
    allergies: patient.allergies,
    intolerances: patient.intolerances,
    aversions: patient.aversions,
    allergiesOther: patient.allergies_other,
    declared: prefs
      ? { allergies: prefs.allergies, intolerances: prefs.intolerances, dislikes: prefs.dislikes, allergiesOther: prefs.allergies_other }
      : null,
  });
}

export interface PlanSafetyIssue {
  name: string;
  reason: string;
  meals: number;
  /** true = solo es un gusto (no le gusta): avisa, pero no bloquea la aprobación. */
  taste: boolean;
}

type IssueFood = Pick<PlanFood, "name" | "allergens" | "origin" | "category">;

/** Alimentos de un plan que hoy no son aptos para el paciente (alergias, intolerancias, dieta) o que no le gustan. */
export async function planSafetyIssues(supabase: Client, planId: string, patientId: string): Promise<PlanSafetyIssue[]> {
  const constraints = await loadPatientConstraints(supabase, patientId);
  if (!constraints) return [];
  const { data: rows } = await supabase.from("diet_plan_items").select("meal_id, food:foods(name, allergens, origin, category)").eq("plan_id", planId);
  const mealsByFood = new Map<string, Set<string>>();
  const foods: IssueFood[] = [];
  for (const it of rows ?? []) {
    const f = it.food as unknown as IssueFood | null;
    if (!f) continue;
    foods.push(f);
    if (!mealsByFood.has(f.name)) mealsByFood.set(f.name, new Set());
    mealsByFood.get(f.name)!.add(it.meal_id);
  }
  const counts = new Map([...mealsByFood].map(([k, v]) => [k, v.size]));
  return unsafeFoodsIn(foods, constraints, "todo").map(({ food, reason }) => ({
    name: food.name,
    reason,
    meals: counts.get(food.name) ?? 0,
    taste: isTasteReason(reason),
  }));
}

export function describeSafetyIssues(issues: PlanSafetyIssue[]): string {
  return issues.map((i) => `${i.name} (${i.reason})`).join(", ");
}

/**
 * Planes APROBADOS (los que ve el paciente) que hoy contienen alimentos no aptos o que no le gustan.
 * Tres consultas en total, sea cual sea el número de pacientes.
 */
export async function approvedPlansWithIssues(
  supabase: Client,
): Promise<Array<{ planId: string; patientId: string; who: string; approvedAt: string; issues: PlanSafetyIssue[] }>> {
  const { data: plans } = await supabase
    .from("diet_plans")
    .select("id, patient_id, approved_at, patient:patients(first_name, last_name, diet_type, allergies, intolerances, aversions, allergies_other)")
    .eq("status", "aprobado");
  if (!plans?.length) return [];
  const [{ data: prefs }, { data: items }] = await Promise.all([
    supabase
      .from("patient_preferences")
      .select("patient_id, allergies, intolerances, dislikes, allergies_other")
      .in("patient_id", plans.map((p) => p.patient_id)),
    supabase
      .from("diet_plan_items")
      .select("plan_id, meal_id, food:foods(name, allergens, origin, category)")
      .in("plan_id", plans.map((p) => p.id)),
  ]);
  const prefsBy = new Map((prefs ?? []).map((p) => [p.patient_id, p]));
  const out = [];
  for (const plan of plans) {
    const pt = plan.patient as unknown as {
      first_name: string;
      last_name: string;
      diet_type: string;
      allergies: string[];
      intolerances: string[];
      aversions: string[];
      allergies_other: string | null;
    } | null;
    if (!pt) continue;
    const pr = prefsBy.get(plan.patient_id);
    const constraints = buildConstraints({
      diet: pt.diet_type,
      allergies: pt.allergies,
      intolerances: pt.intolerances,
      aversions: pt.aversions,
      allergiesOther: pt.allergies_other,
      declared: pr ? { allergies: pr.allergies, intolerances: pr.intolerances, dislikes: pr.dislikes, allergiesOther: pr.allergies_other } : null,
    });
    const mine = (items ?? []).filter((i) => i.plan_id === plan.id);
    const mealsByFood = new Map<string, Set<string>>();
    for (const it of mine) {
      const f = it.food as unknown as { name: string } | null;
      if (!f) continue;
      if (!mealsByFood.has(f.name)) mealsByFood.set(f.name, new Set());
      mealsByFood.get(f.name)!.add(it.meal_id);
    }
    const issues = unsafeFoodsIn(
      mine.map((i) => i.food as unknown as IssueFood).filter(Boolean),
      constraints,
      "todo",
    ).map(({ food, reason }) => ({ name: food.name, reason, meals: mealsByFood.get(food.name)?.size ?? 0, taste: isTasteReason(reason) }));
    if (issues.length) out.push({ planId: plan.id, patientId: plan.patient_id, who: `${pt.first_name} ${pt.last_name}`, approvedAt: plan.approved_at ?? "", issues });
  }
  return out;
}
