import "server-only";
import type { Branding, EvolutionPdfData, PdfShoppingGroup, PlanPdfData } from "@/components/pdf/types";
import { formatShoppingQty, shoppingBlocks, type ShoppingPeriod } from "@/lib/diet/plan";
import { formatQty, type Measurable } from "@/lib/nutrition/units";
import { ageInYears } from "@/lib/nutrition/anthropometry";
import { MEAL_LABEL, type MealSlot } from "@/lib/nutrition/schedule";
import { GOAL_OPTIONS, labelOf, SEX_LABEL } from "@/lib/patients/constants";
import { FOOD_CATEGORY_OPTIONS } from "@/lib/recipes/constants";
import { createClient } from "@/lib/supabase/server";

type Supa = Awaited<ReturnType<typeof createClient>>;

/** Datos de cabecera de los PDF (con URL firmada temporal del logo). */
export async function getBranding(supabase: Supa): Promise<Branding> {
  const { data: c } = await supabase.from("clinics").select("name, professional_name, professional_id, phone, email, address, logo_path").maybeSingle();
  let logoUrl: string | null = null;
  if (c?.logo_path) {
    const { data } = await supabase.storage.from("clinic-assets").createSignedUrl(c.logo_path, 600);
    logoUrl = data?.signedUrl ?? null;
  }
  return {
    clinicName: c?.name ?? "NutriLife",
    professionalName: c?.professional_name ?? null,
    professionalId: c?.professional_id ?? null,
    phone: c?.phone ?? null,
    email: c?.email ?? null,
    address: c?.address ?? null,
    logoUrl,
  };
}

interface PlanRowLike {
  title: string;
  days: number;
  start_date: string | null;
  approved_at: string | null;
  created_at: string;
  requirements: unknown;
  recommendations: unknown;
  diet_plan_meals: Array<{
    day_index: number;
    slot: string;
    meal_time: string | null;
    title: string | null;
    position: number;
    diet_plan_items: Array<{ grams: number; note: string | null; position: number; food: unknown }>;
  }>;
}

type FoodLike = { id: string; name: string; category: string; kcal: number; protein_g: number; carbs_g: number; fat_g: number } & Measurable;

export function buildPlanPdfData(plan: PlanRowLike, patientName: string, branding: Branding): PlanPdfData {
  const req = (plan.requirements ?? {}) as { targetKcal?: number; proteinG?: number; carbsG?: number; fatG?: number; fiberG?: number; waterL?: number };
  const rec = (plan.recommendations ?? {}) as Partial<PlanPdfData["recommendations"]>;
  const meals = [...plan.diet_plan_meals].sort((a, b) => a.day_index - b.day_index || a.position - b.position);
  const allItems: Array<{ day: number; food: FoodLike; grams: number }> = [];
  const pdfMeals = meals.map((m) => ({
    day: m.day_index,
    label: MEAL_LABEL[m.slot as MealSlot] ?? m.slot,
    time: m.meal_time?.slice(0, 5) ?? "",
    title: m.title ?? "",
    items: [...m.diet_plan_items]
      .sort((a, b) => a.position - b.position)
      .map((i) => {
        const f = i.food as FoodLike;
        const g = Number(i.grams);
        allItems.push({ day: m.day_index, food: f, grams: g });
        const k = g / 100;
        return { name: f.name, grams: g, qty: formatQty(g, f), kcal: Number(f.kcal) * k, protein: Number(f.protein_g) * k, carbs: Number(f.carbs_g) * k, fat: Number(f.fat_g) * k, note: i.note };
      }),
  }));
  const groupsFor = (period: ShoppingPeriod) =>
    shoppingBlocks(allItems, plan.days, period).map((b) => ({
      label: b.from === b.to ? `Día ${b.from}` : `Días ${b.from}–${b.to}`,
      repeated: b.repeated,
      groups: [...new Set(b.rows.map((l) => l.category))].map(
        (cat): PdfShoppingGroup => ({
          category: labelOf(FOOD_CATEGORY_OPTIONS, cat),
          items: b.rows.filter((l) => l.category === cat).map((l) => ({ name: l.name, qty: formatShoppingQty(l.grams, l) })),
        }),
      ),
    }));
  return {
    branding,
    patientName,
    title: plan.title,
    createdAt: plan.approved_at ?? plan.created_at,
    startDate: plan.start_date,
    days: plan.days,
    targets: req.targetKcal
      ? { kcal: req.targetKcal, protein: req.proteinG ?? 0, carbs: req.carbsG ?? 0, fat: req.fatG ?? 0, fiber: req.fiberG ?? 0, water: req.waterL ?? 0 }
      : null,
    meals: pdfMeals,
    recommendations: {
      hidratacion: rec.hidratacion ?? "",
      habitos: rec.habitos ?? [],
      organizacion: rec.organizacion ?? [],
      suplementacion: rec.suplementacion ?? [],
      observaciones: rec.observaciones ?? "",
    },
    shopping: { semana: groupsFor("semana"), quincena: groupsFor("quincena"), mes: groupsFor("mes") },
  };
}

export async function buildEvolutionData(supabase: Supa, patientId: string, branding: Branding): Promise<EvolutionPdfData | null> {
  const { data: p } = await supabase.from("patients").select("first_name, last_name, birth_date, sex, goals, goals_notes").eq("id", patientId).maybeSingle();
  if (!p) return null;
  const { data: ms } = await supabase
    .from("measurements")
    .select("measured_at, weight_kg, bmi, body_fat_pct, muscle_mass_kg, waist_cm, hip_cm")
    .eq("patient_id", patientId)
    .order("measured_at", { ascending: true });
  const n = (v: unknown) => (v === null || v === undefined ? null : Number(v));
  return {
    branding,
    patientName: `${p.first_name} ${p.last_name}`,
    patientMeta: `${SEX_LABEL[p.sex]} · ${ageInYears(p.birth_date)} años`,
    goals: p.goals.map((g) => labelOf(GOAL_OPTIONS, g)),
    createdAt: new Date().toISOString(),
    rows: (ms ?? []).map((m) => ({ date: m.measured_at, weight: n(m.weight_kg), bmi: n(m.bmi), fat: n(m.body_fat_pct), muscle: n(m.muscle_mass_kg), waist: n(m.waist_cm), hip: n(m.hip_cm) })),
    notes: p.goals_notes ?? "",
  };
}
