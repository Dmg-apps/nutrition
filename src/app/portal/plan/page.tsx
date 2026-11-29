import { Salad } from "lucide-react";
import type { Metadata } from "next";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { EmptyState } from "@/components/ui/misc";
import { requirePatient } from "@/lib/auth";
import { formatShoppingQty, shoppingList } from "@/lib/diet/plan";
import { MEAL_LABEL, type MealSlot } from "@/lib/nutrition/schedule";
import { FOOD_CATEGORY_OPTIONS } from "@/lib/recipes/constants";
import { labelOf } from "@/lib/patients/constants";
import { createClient } from "@/lib/supabase/server";
import { PlanPdfButton } from "@/components/pdf/pdf-download";
import { buildPlanPdfData, getBranding } from "@/lib/pdf/data";
import { cn, formatDate, formatNumber } from "@/lib/utils";

export const metadata: Metadata = { title: "Mi plan" };

interface Recs {
  hidratacion?: string;
  habitos?: string[];
  organizacion?: string[];
  suplementacion?: Array<{ nombre: string; motivo: string }>;
  observaciones?: string;
}

export default async function PortalPlanPage({ searchParams }: { searchParams: Promise<{ dia?: string; vista?: string }> }) {
  const user = await requirePatient();
  const sp = await searchParams;
  const supabase = await createClient();
  // RLS: solo planes aprobados del propio paciente.
  const { data: plan } = await supabase
    .from("diet_plans")
    .select("id, title, days, start_date, approved_at, created_at, requirements, recommendations, diet_plan_meals(id, day_index, slot, meal_time, title, position, diet_plan_items(id, grams, note, position, food:foods(id, name, category, kcal, protein_g, carbs_g, fat_g)))")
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

  const pdfData = buildPlanPdfData(plan as never, user.fullName, await getBranding(supabase));
  const meals = [...plan.diet_plan_meals].sort((a, b) => a.day_index - b.day_index || a.position - b.position);
  const view = sp.vista === "compra" || sp.vista === "consejos" ? sp.vista : "menu";
  const day = Math.min(plan.days - 1, Math.max(0, Number(sp.dia ?? 0) || 0));
  const recs = (plan.recommendations ?? {}) as Recs;
  const shopping = shoppingList(
    meals.flatMap((m) => m.diet_plan_items.map((i) => ({ food: i.food as unknown as { id: string; name: string; category: string }, grams: Number(i.grams) }))),
  );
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
                      <li key={i.id} className="flex justify-between gap-3 px-4 py-2">
                        <span>
                          {(i.food as unknown as { name: string }).name}
                          {i.note && <span className="text-ink-muted"> · {i.note}</span>}
                        </span>
                        <span className="tabular text-ink-muted">{formatNumber(i.grams)} g</span>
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
                      <span className="tabular text-ink-muted">{formatShoppingQty(s.grams)}</span>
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
