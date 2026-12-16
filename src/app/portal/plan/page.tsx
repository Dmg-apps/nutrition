import { Salad } from "lucide-react";
import type { Metadata } from "next";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { EmptyState } from "@/components/ui/misc";
import { requirePatient } from "@/lib/auth";
import { defaultPeriod, formatShoppingQty, isShoppingPeriod, periodLabel, SHOPPING_PERIODS, shoppingBlocks, isTasteReason, unsafeFoodsIn, type PlanFood } from "@/lib/diet/plan";
import { loadPatientConstraints } from "@/lib/diet/patient-constraints";
import { Alert } from "@/components/ui/misc";
import { formatQty, type Measurable } from "@/lib/nutrition/units";
import { MEAL_LABEL, type MealSlot } from "@/lib/nutrition/schedule";
import { FOOD_CATEGORY_OPTIONS } from "@/lib/recipes/constants";
import { labelOf } from "@/lib/patients/constants";
import { createClient } from "@/lib/supabase/server";
import { PlanPdfButton } from "@/components/pdf/pdf-download";
import { buildPlanPdfData, getBranding } from "@/lib/pdf/data";
import { cn, formatDate } from "@/lib/utils";

export const metadata: Metadata = { title: "Mi plan" };

interface Recs {
  hidratacion?: string;
  habitos?: string[];
  organizacion?: string[];
  suplementacion?: Array<{ nombre: string; motivo: string }>;
  observaciones?: string;
}

export default async function PortalPlanPage({ searchParams }: { searchParams: Promise<{ dia?: string; vista?: string; periodo?: string; bloque?: string }> }) {
  const user = await requirePatient();
  const sp = await searchParams;
  const supabase = await createClient();
  // RLS: solo planes aprobados del propio paciente.
  const { data: plan } = await supabase
    .from("diet_plans")
    .select("id, title, days, start_date, approved_at, created_at, requirements, recommendations, diet_plan_meals(id, day_index, slot, meal_time, title, position, diet_plan_items(id, grams, note, position, food:foods(id, name, category, kcal, protein_g, carbs_g, fat_g, unit, density_g_ml, allergens, origin)))")
    .eq("status", "aprobado")
    .order("approved_at", { ascending: false })
    .limit(1)
    .maybeSingle();

  if (!plan) {
    return (
      <div className="rounded-[var(--radius-card)] border border-sand-200 bg-white">
        <EmptyState icon={Salad} title="Aún no tienes un plan" description="Cuando tu nutricionista apruebe tu plan nutricional, lo verás aquí con tu menú y tu lista de la compra." />
      </div>
    );
  }

  // Seguridad: se contrasta el plan con la ficha ACTUAL (una alergia añadida después de aprobarlo).
  const { data: me } = await supabase.from("patients").select("id").maybeSingle();
  const constraints = me ? await loadPatientConstraints(supabase, me.id) : null;
  type SafetyFood = Pick<PlanFood, "name" | "allergens" | "origin" | "category">;
  const flagged = constraints
    ? unsafeFoodsIn(
        plan.diet_plan_meals.flatMap((m) => m.diet_plan_items.map((i) => i.food as unknown as SafetyFood)).filter(Boolean),
        constraints,
        "todo",
      )
    : [];
  const unsafe = new Map(flagged.filter((u) => !isTasteReason(u.reason)).map((u) => [u.food.name, u.reason]));
  const disliked = new Set(flagged.filter((u) => isTasteReason(u.reason)).map((u) => u.food.name));

  const pdfData = buildPlanPdfData(plan as never, user.fullName, await getBranding(supabase));
  const meals = [...plan.diet_plan_meals].sort((a, b) => a.day_index - b.day_index || a.position - b.position);
  const view = sp.vista === "compra" || sp.vista === "consejos" ? sp.vista : "menu";
  const day = Math.min(plan.days - 1, Math.max(0, Number(sp.dia ?? 0) || 0));
  const recs = (plan.recommendations ?? {}) as Recs;
  const period = isShoppingPeriod(sp.periodo) ? sp.periodo : defaultPeriod(plan.days);
  const blocks = shoppingBlocks(
    meals.flatMap((m) =>
      m.diet_plan_items.map((i) => ({ day: m.day_index, food: i.food as unknown as { id: string; name: string; category: string } & Measurable, grams: Number(i.grams) })),
    ),
    plan.days,
    period,
  );
  const blockIdx = Math.min(blocks.length - 1, Math.max(0, Number(sp.bloque ?? 0) || 0));
  const currentBlock = blocks[blockIdx];
  const shopping = currentBlock.rows;
  const tab = (active: boolean) => cn("-mb-px border-b-2 py-2 text-[13px] font-medium", active ? "border-ink text-ink" : "border-transparent text-ink-muted hover:text-ink");

  return (
    <div className="grid gap-5">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div>
        <h1 className="text-xl font-semibold tracking-[-0.015em]">{plan.title}</h1>
        <p className="mt-1 text-[13px] text-ink-muted">
          {plan.days} {plan.days === 1 ? "día" : "días"}
          {plan.start_date && ` · desde ${formatDate(plan.start_date)}`} · aprobado por tu nutricionista el {formatDate(plan.approved_at)}
        </p>
        </div>
        <PlanPdfButton data={pdfData} />
      </div>
      {unsafe.size > 0 && (
        <Alert tone="danger" title="No tomes estos alimentos">
          Tu plan incluye alimentos que no son aptos según lo que consta ahora en tu ficha: <strong>{[...unsafe.keys()].join(", ")}</strong>. Están marcados en rojo en el
          menú. Tu nutricionista lo verá al revisar tu plan; mientras tanto, no los consumas y, si tienes dudas, contacta con tu consulta.
        </Alert>
      )}
      {disliked.size > 0 && (
        <Alert tone="warning" title="Hay alimentos que nos has dicho que no te gustan">
          <strong>{[...disliked].join(", ")}</strong>. Tu nutricionista ya está avisado y te propondrá una alternativa. Mientras tanto
          puedes cambiarlos por otro alimento parecido de su mismo grupo.
        </Alert>
      )}

      <nav className="flex gap-4 overflow-x-auto border-b border-sand-200">
        <a href="/portal/plan" className={tab(view === "menu")}>
          Menú
        </a>
        <a href="/portal/plan?vista=consejos" className={tab(view === "consejos")}>
          Recomendaciones
        </a>
        <a href="/portal/plan?vista=compra" className={tab(view === "compra")}>
          Lista de la compra
        </a>
      </nav>

      {view === "menu" && (
        <>
          <div className="flex flex-wrap gap-1">
            {Array.from({ length: plan.days }, (_, d) => (
              <a
                key={d}
                href={`/portal/plan?dia=${d}`}
                className={cn("rounded-md border px-3 py-1 text-xs font-medium", d === day ? "border-ink bg-ink text-white" : "border-sand-200 bg-white text-ink-soft hover:border-sand-300")}
              >
                Día {d + 1}
              </a>
            ))}
          </div>
          {meals
            .filter((m) => m.day_index === day)
            .map((m) => (
              <Card key={m.id}>
                <CardHeader className="flex-row items-baseline justify-between">
                  <CardTitle>
                    {MEAL_LABEL[m.slot as MealSlot]} · <span className="font-normal text-ink-soft">{m.title}</span>
                  </CardTitle>
                  <span className="tabular text-xs text-ink-muted">{m.meal_time?.slice(0, 5)}</span>
                </CardHeader>
                <ul className="divide-y divide-sand-100 text-[13px]">
                  {[...m.diet_plan_items]
                    .sort((a, b) => a.position - b.position)
                    .map((i) => (
                      <li
                        key={i.id}
                        className={cn(
                          "flex justify-between gap-3 px-4 py-2",
                          unsafe.has((i.food as unknown as { name: string }).name) && "bg-danger-50 text-danger-600",
                          disliked.has((i.food as unknown as { name: string }).name) && "bg-warning-50",
                        )}
                      >
                        <span>
                          {(i.food as unknown as { name: string }).name}
                          {unsafe.has((i.food as unknown as { name: string }).name) && (
                            <span className="font-medium"> · No apto ({unsafe.get((i.food as unknown as { name: string }).name)})</span>
                          )}
                          {disliked.has((i.food as unknown as { name: string }).name) && <span className="font-medium"> · No te gusta</span>}
                          {i.note && <span className="text-ink-muted"> · {i.note}</span>}
                        </span>
                        <span className="tabular text-ink-muted">{formatQty(Number(i.grams), i.food as unknown as Measurable)}</span>
                      </li>
                    ))}
                </ul>
              </Card>
            ))}
        </>
      )}

      {view === "consejos" && (
        <Card>
          <CardContent className="grid gap-5 text-[13px] text-ink-soft">
            {recs.hidratacion && (
              <section>
                <h2 className="mb-1 font-semibold text-ink">Hidratación</h2>
                <p>{recs.hidratacion}</p>
              </section>
            )}
            {!!recs.habitos?.length && (
              <section>
                <h2 className="mb-1 font-semibold text-ink">Hábitos</h2>
                <ul className="list-disc pl-5">{recs.habitos.map((h, i) => <li key={i}>{h}</li>)}</ul>
              </section>
            )}
            {!!recs.organizacion?.length && (
              <section>
                <h2 className="mb-1 font-semibold text-ink">Organización</h2>
                <ul className="list-disc pl-5">{recs.organizacion.map((h, i) => <li key={i}>{h}</li>)}</ul>
              </section>
            )}
            {!!recs.suplementacion?.length && (
              <section>
                <h2 className="mb-1 font-semibold text-ink">Suplementación indicada por tu nutricionista</h2>
                <ul className="list-disc pl-5">{recs.suplementacion.map((s, i) => <li key={i}><strong>{s.nombre}</strong>: {s.motivo}</li>)}</ul>
              </section>
            )}
            {recs.observaciones && (
              <section>
                <h2 className="mb-1 font-semibold text-ink">Observaciones</h2>
                <p>{recs.observaciones}</p>
              </section>
            )}
          </CardContent>
        </Card>
      )}

      {view === "compra" && (
        <div className="flex flex-wrap items-center justify-between gap-2">
          <p className="text-xs text-ink-muted">
            Cantidades en crudo para {periodLabel(period)}
            {currentBlock.repeated ? `; tu plan de ${plan.days} días se repite hasta cubrirlo` : ""}.
          </p>
          <div role="radiogroup" aria-label="Periodo" className="inline-flex rounded-lg border border-sand-200 bg-white p-0.5">
            {SHOPPING_PERIODS.map((p) => (
              <a
                key={p.key}
                href={`/portal/plan?vista=compra&periodo=${p.key}`}
                role="radio"
                aria-checked={period === p.key}
                className={cn("rounded-md px-3 py-1 text-xs font-medium", period === p.key ? "bg-ink text-white" : "text-ink-muted hover:text-ink")}
              >
                {p.label}
              </a>
            ))}
          </div>
        </div>
      )}
      {view === "compra" && blocks.length > 1 && (
        <div className="flex flex-wrap gap-1">
          {blocks.map((b, i) => (
            <a
              key={b.from}
              href={`/portal/plan?vista=compra&periodo=${period}&bloque=${i}`}
              className={cn("rounded-md border px-3 py-1 text-xs font-medium", i === blockIdx ? "border-ink bg-ink text-white" : "border-sand-200 bg-white text-ink-soft hover:border-sand-300")}
            >
              {b.from === b.to ? `Día ${b.from}` : `Días ${b.from}–${b.to}`}
            </a>
          ))}
        </div>
      )}
      {view === "compra" && (
        <div className="grid gap-px overflow-hidden rounded-[var(--radius-card)] border border-sand-200 bg-sand-200 sm:grid-cols-2">
          {[...new Set(shopping.map((s) => s.category))].map((cat) => (
            <section key={cat} className="bg-white p-4">
              <h2 className="mb-2 text-xs font-semibold text-ink-soft">{labelOf(FOOD_CATEGORY_OPTIONS, cat)}</h2>
              <ul className="grid gap-1 text-[13px]">
                {shopping
                  .filter((s) => s.category === cat)
                  .map((s) => (
                    <li key={s.foodId} className="flex justify-between gap-3">
                      <span>{s.name}</span>
                      <span className="tabular text-ink-muted">{formatShoppingQty(s.grams, s)}</span>
                    </li>
                  ))}
              </ul>
            </section>
          ))}
        </div>
      )}
    </div>
  );
}
