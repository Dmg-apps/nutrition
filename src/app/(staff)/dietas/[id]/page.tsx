import { ArrowUpRight, Sparkles } from "lucide-react";
import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import type { FoodHit } from "@/app/actions/recipes";
import { PlanEditor, type EditorMeal, type Recs, type RecipeOption } from "@/components/diets/plan-editor";
import { PlanMetaForm } from "@/components/diets/plan-meta-form";
import { qtyText } from "@/lib/nutrition/units";
import { PlanPdfButton } from "@/components/pdf/pdf-download";
import { buildPlanPdfData, getBranding } from "@/lib/pdf/data";
import { FlashToast } from "@/components/patients/flash-toast";
import { Badge } from "@/components/ui/badge";
import { Alert } from "@/components/ui/misc";
import type { RequirementsResult } from "@/lib/nutrition/types";
import type { MealSlot } from "@/lib/nutrition/schedule";
import { FOOD_COMPOSITION_COLUMNS } from "@/lib/recipes/constants";
import { createClient } from "@/lib/supabase/server";
import { formatDate } from "@/lib/utils";
import { planSafetyIssues } from "@/lib/diet/patient-constraints";
import { FixPlanButton } from "@/components/diets/fix-plan-button";

export const metadata: Metadata = { title: "Plan nutricional" };

const STATUS_TONE = { borrador: "warning", aprobado: "sage", archivado: "neutral" } as const;
const STATUS_TEXT = { borrador: "Borrador", aprobado: "Aprobado", archivado: "Archivado" } as const;

export default async function PlanPage({ params, searchParams }: { params: Promise<{ id: string }>; searchParams: Promise<{ nuevo?: string; version?: string; corregido?: string }> }) {
  const { id } = await params;
  const sp = await searchParams;
  const supabase = await createClient();
  const { data: plan } = await supabase
    .from("diet_plans")
    .select(
      `*, patient:patients(id, first_name, last_name), diet_plan_meals(id, day_index, slot, meal_time, title, recipe_id, target_kcal, position,
       diet_plan_items(id, grams, note, position, food:foods(${FOOD_COMPOSITION_COLUMNS})))`,
    )
    .eq("id", id)
    .maybeSingle();
  if (!plan) notFound();

  const { data: recipeRows } = await supabase
    .from("recipes")
    .select(`id, name, servings, recipe_ingredients(grams, note, position, food:foods(${FOOD_COMPOSITION_COLUMNS}))`)
    .order("name");
  const recipes = (recipeRows ?? []) as unknown as Array<RecipeOption & { recipe_ingredients: RecipeOption["ingredients"] }>;

  const branding = await getBranding(supabase);
  const pdfData = buildPlanPdfData(
    plan as never,
    plan.patient ? `${(plan.patient as { first_name: string }).first_name} ${(plan.patient as { last_name: string }).last_name}` : "",
    branding,
  );
  const meals: EditorMeal[] = [...plan.diet_plan_meals]
    .sort((a, b) => a.day_index - b.day_index || a.position - b.position)
    .map((m) => ({
      key: m.id,
      day_index: m.day_index,
      slot: m.slot as MealSlot,
      meal_time: m.meal_time?.slice(0, 5) ?? "",
      title: m.title ?? "",
      recipe_id: m.recipe_id ?? "",
      target_kcal: m.target_kcal == null ? null : Number(m.target_kcal),
      items: [...m.diet_plan_items]
        .sort((a, b) => a.position - b.position)
        .map((i) => ({ key: i.id, food: i.food as unknown as FoodHit, grams: qtyText(Number(i.grams), i.food as unknown as FoodHit), note: i.note ?? "" })),
    }));
  const rec = (plan.recommendations ?? {}) as Partial<Recs>;
  const recs: Recs = {
    hidratacion: rec.hidratacion ?? "",
    habitos: rec.habitos ?? [],
    organizacion: rec.organizacion ?? [],
    suplementacion: rec.suplementacion ?? [],
    observaciones: rec.observaciones ?? "",
  };
  const req = (plan.requirements ?? {}) as Partial<RequirementsResult>;
  const targets = req.targetKcal ? { targetKcal: req.targetKcal, proteinG: req.proteinG!, carbsG: req.carbsG!, fatG: req.fatG!, fiberG: req.fiberG! } : null;
  const p = (plan.params ?? {}) as { window?: { start: string; end: string }; fasting?: boolean };
  const patient = plan.patient as { id: string; first_name: string; last_name: string } | null;
  const fastingWindow = p.fasting && p.window ? `${p.window.start}–${p.window.end}` : null;
  // Se comprueba siempre con la ficha ACTUAL: una alergia añadida después invalida el plan.
  const safetyIssues = patient && plan.status !== "archivado" ? await planSafetyIssues(supabase, plan.id, patient.id) : [];
  const unsafeIssues = safetyIssues.filter((i) => !i.taste);
  const tasteIssues = safetyIssues.filter((i) => i.taste);

  return (
    <>
      {sp.nuevo && <FlashToast message={plan.generator === "ia" ? "Borrador generado. Revísalo antes de aprobarlo." : "Plantilla creada."} />}
      {sp.version && <FlashToast message="Nueva versión creada como borrador." />}
      {sp.corregido && <FlashToast message="Versión corregida creada como borrador: revisa los cambios y apruébala." />}

      <div className="mb-4 flex flex-col gap-3 lg:flex-row lg:items-start lg:justify-between">
        <div>
          <div className="flex flex-wrap items-center gap-2">
            <h1 className="text-xl font-semibold tracking-[-0.015em]">{plan.title}</h1>
            <Badge tone={STATUS_TONE[plan.status]}>{STATUS_TEXT[plan.status]}</Badge>
            <Badge>v{plan.version}</Badge>
            {plan.generator === "ia" && (
              <Badge tone="info">
                <Sparkles className="size-3" /> Propuesto con IA
              </Badge>
            )}
          </div>
          <p className="mt-1 text-[13px] text-ink-muted">
            {patient && (
              <Link href={`/pacientes/${patient.id}`} className="inline-flex items-center gap-0.5 font-medium text-ink hover:underline">
                {patient.first_name} {patient.last_name} <ArrowUpRight className="size-3" />
              </Link>
            )}{" "}
            · {plan.days} {plan.days === 1 ? "día" : "días"} · {plan.meals_per_day} comidas/día
            {plan.start_date && ` · desde ${formatDate(plan.start_date)}`}
            {plan.approved_at && ` · aprobado el ${formatDate(plan.approved_at)}`}
          </p>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          {plan.status === "borrador" && <PlanMetaForm planId={plan.id} title={plan.title} startDate={plan.start_date ?? ""} />}
          <PlanPdfButton data={pdfData} />
        </div>
      </div>

      {targets && (
        <p className="mb-4 text-xs text-ink-muted">
          Objetivo diario calculado ({req.formulaUsed === "harris_benedict" ? "Harris-Benedict" : req.formulaUsed === "katch_mcardle" ? "Katch-McArdle" : "Mifflin-St Jeor"}):{" "}
          <span className="tabular font-medium text-ink">
            {targets.targetKcal} kcal · P {targets.proteinG} g · H {targets.carbsG} g · G {targets.fatG} g · fibra {targets.fiberG} g · agua {req.waterL} l
          </span>
        </p>
      )}

      {unsafeIssues.length > 0 && (
        <Alert tone="danger" title="Este plan contiene alimentos no aptos para el paciente" className="mb-4">
          <ul className="list-disc pl-4">
            {unsafeIssues.map((i) => (
              <li key={i.name}>
                <strong>{i.name}</strong> · {i.reason} · en {i.meals} {i.meals === 1 ? "comida" : "comidas"}
              </li>
            ))}
          </ul>
          <p className="mt-2">
            {plan.status === "aprobado"
              ? "La ficha del paciente ha cambiado después de aprobar el plan. Crea la versión corregida, revísala y apruébala; el paciente ve un aviso en su portal mientras tanto."
              : "El plan no se podrá aprobar mientras los contenga."}
          </p>
          {tasteIssues.length === 0 && <FixPlanButton planId={plan.id} approved={plan.status === "aprobado"} />}
        </Alert>
      )}

      {tasteIssues.length > 0 && (
        <Alert tone="warning" title="El plan incluye alimentos que al paciente no le gustan" className="mb-4">
          <ul className="list-disc pl-4">
            {tasteIssues.map((i) => (
              <li key={i.name}>
                <strong>{i.name}</strong> · {i.reason} · en {i.meals} {i.meals === 1 ? "comida" : "comidas"}
              </li>
            ))}
          </ul>
          <p className="mt-2">
            Se pueden sustituir automáticamente por alimentos equivalentes de su mismo grupo y con la misma energía
            {unsafeIssues.length > 0 ? " (junto con los no aptos)" : ""}.
          </p>
          <FixPlanButton planId={plan.id} approved={plan.status === "aprobado"} />
        </Alert>
      )}

      {plan.warnings.length > 0 && plan.status === "borrador" && (
        <Alert tone="warning" title="Revisa estos puntos antes de aprobar" className="mb-4">
          <ul className="list-disc pl-4">
            {plan.warnings.map((w) => (
              <li key={w}>{w}</li>
            ))}
          </ul>
        </Alert>
      )}

      <PlanEditor
        key={`${plan.id}-${plan.updated_at}`}
        planId={plan.id}
        status={plan.status}
        days={plan.days}
        initialMeals={meals}
        initialRecs={recs}
        targets={targets}
        recipes={recipes.map((r) => ({ id: r.id, name: r.name, servings: r.servings, ingredients: r.recipe_ingredients }))}
        window={fastingWindow}
      />
    </>
  );
}
