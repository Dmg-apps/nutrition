"use client";

import { AlertTriangle, CheckCircle2, ChefHat, CopyPlus, Plus, Trash2, X } from "lucide-react";
import { useMemo, useState, useTransition } from "react";
import { toast } from "sonner";
import type { FoodHit } from "@/app/actions/recipes";
import { approvePlan, createPlanVersion, deletePlan, savePlanContent } from "@/app/actions/diets";
import { FoodPicker } from "@/components/recipes/recipe-form";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { ConfirmDialog } from "@/components/ui/confirm-dialog";
import { Input, Select, Textarea } from "@/components/ui/form";
import { Alert } from "@/components/ui/misc";
import { defaultPeriod, deviationPct, formatShoppingQty, periodLabel, SHOPPING_PERIODS, shoppingBlocks, type ShoppingBlock, type ShoppingPeriod } from "@/lib/diet/plan";
import { formatQty, fromDisplayQty, qtyText, unitLabel } from "@/lib/nutrition/units";
import { totalsFor } from "@/lib/nutrition/recipes";
import { MEAL_LABEL, type MealSlot } from "@/lib/nutrition/schedule";
import { FOOD_CATEGORY_OPTIONS } from "@/lib/recipes/constants";
import { labelOf } from "@/lib/patients/constants";
import { cn, formatNumber } from "@/lib/utils";

export interface EditorItem {
  key: string;
  food: FoodHit;
  /** Cantidad en la unidad del alimento (g o ml), tal como se escribe. */
  grams: string;
  note: string;
}
export interface EditorMeal {
  key: string;
  day_index: number;
  slot: MealSlot;
  meal_time: string;
  title: string;
  recipe_id: string;
  target_kcal: number | null;
  items: EditorItem[];
}
export interface Recs {
  hidratacion: string;
  habitos: string[];
  organizacion: string[];
  suplementacion: Array<{ nombre: string; motivo: string }>;
  observaciones: string;
}
export interface RecipeOption {
  id: string;
  name: string;
  servings: number;
  ingredients: Array<{ food: FoodHit; grams: number; note: string | null }>;
}
interface Targets {
  targetKcal: number;
  proteinG: number;
  carbsG: number;
  fatG: number;
  fiberG: number;
}

const num = (g: string) => {
  const n = Number(g.replace(",", "."));
  return Number.isFinite(n) && n > 0 ? n : 0;
};
const key = () => crypto.randomUUID();
/** Gramos reales de una línea (convierte ml → g en líquidos). */
const gramsOf = (i: EditorItem) => fromDisplayQty(num(i.grams), i.food);


export function PlanEditor({
  planId,
  status,
  days,
  initialMeals,
  initialRecs,
  targets,
  recipes,
  window,
}: {
  planId: string;
  status: "borrador" | "aprobado" | "archivado";
  days: number;
  initialMeals: EditorMeal[];
  initialRecs: Recs;
  targets: Targets | null;
  recipes: RecipeOption[];
  window: string | null;
}) {
  const readOnly = status !== "borrador";
  const [meals, setMeals] = useState(initialMeals);
  const [recs, setRecs] = useState(initialRecs);
  const [tab, setTab] = useState<string>("0");
  const [dirty, setDirty] = useState(false);
  const [pending, start] = useTransition();

  function mutate(fn: (m: EditorMeal[]) => EditorMeal[]) {
    setMeals(fn);
    setDirty(true);
  }
  const updateMeal = (k: string, patch: Partial<EditorMeal>) => mutate((ms) => ms.map((m) => (m.key === k ? { ...m, ...patch } : m)));
  const updateItem = (mk: string, ik: string, patch: Partial<EditorItem>) =>
    mutate((ms) => ms.map((m) => (m.key === mk ? { ...m, items: m.items.map((i) => (i.key === ik ? { ...i, ...patch } : i)) } : m)));

  const payload = () => ({
    meals: meals.map((m) => ({
      day_index: m.day_index,
      slot: m.slot,
      meal_time: m.meal_time.slice(0, 5),
      title: m.title,
      recipe_id: m.recipe_id,
      target_kcal: m.target_kcal,
      items: m.items.filter((i) => num(i.grams) > 0).map((i) => ({ food_id: i.food.id, grams: Math.round(gramsOf(i) * 10) / 10, note: i.note })),
    })),
    recommendations: {
      ...recs,
      habitos: recs.habitos.map((s) => s.trim()).filter(Boolean),
      organizacion: recs.organizacion.map((s) => s.trim()).filter(Boolean),
      suplementacion: recs.suplementacion.filter((s) => s.nombre.trim()),
    },
  });

  async function save(silent = false) {
    const r = await savePlanContent(planId, payload());
    if (r.ok) {
      setDirty(false);
      if (!silent) toast.success(r.message);
    } else toast.error(r.message);
    return r.ok;
  }

  const [period, setPeriod] = useState<ShoppingPeriod>(defaultPeriod(days));
  const [block, setBlock] = useState(0);
  const allItems = meals.flatMap((m) => m.items.map((i) => ({ day: m.day_index, food: i.food, grams: gramsOf(i) })));
  const blocks = useMemo(() => shoppingBlocks(allItems, days, period), [allItems, days, period]);
  const current = blocks[Math.min(block, blocks.length - 1)];
  const shopping = current.rows;

  const dayTabs = Array.from({ length: days }, (_, d) => String(d));
  const [lastDay, setLastDay] = useState("0");

  return (
    <div className="grid gap-5">
      {/* Barra de acciones */}
      <div className="sticky top-12 z-20 -mx-4 flex flex-wrap items-center justify-between gap-2 border-b border-sand-200 bg-white/95 px-4 py-2.5 backdrop-blur sm:-mx-6 sm:px-6 lg:-mx-8 lg:px-8">
        <div className="flex items-center gap-2 text-xs text-ink-muted">
          {readOnly ? (
            <span className="flex items-center gap-1.5">
              <CheckCircle2 className="size-3.5 text-sage-600" /> {status === "aprobado" ? "Aprobado: visible para el paciente. Solo lectura." : "Archivado. Solo lectura."}
            </span>
          ) : dirty ? (
            <span className="text-warning-700">Cambios sin guardar</span>
          ) : (
            <span>Borrador · todos los cambios guardados</span>
          )}
        </div>
        <div className="flex flex-wrap gap-2">
          {!readOnly && (
            <>
              <ConfirmDialog
                title="Eliminar borrador"
                description="Se eliminará este borrador del plan. Esta acción no se puede deshacer."
                confirmLabel="Eliminar"
                onConfirm={async () => {
                  const r = await deletePlan(planId);
                  if (r && !r.ok) toast.error(r.message);
                }}
                trigger={
                  <Button variant="ghost" size="icon" aria-label="Eliminar borrador" className="text-danger-600 hover:bg-danger-50">
                    <Trash2 />
                  </Button>
                }
              />
              <Button variant="outline" disabled={pending || !dirty} onClick={() => start(async () => void (await save()))}>
                Guardar cambios
              </Button>
              <ConfirmDialog
                tone="primary"
                title="Aprobar plan"
                description="Confirmas que has revisado el plan (alimentos, cantidades, horarios y recomendaciones). Al aprobarlo quedará bloqueado y el paciente lo verá en su portal. Si tiene otro plan aprobado, se archivará."
                confirmLabel="Aprobar plan"
                onConfirm={async () => {
                  if (dirty && !(await save(true))) return;
                  const r = await approvePlan(planId);
                  (r.ok ? toast.success : toast.error)(r.message);
                }}
                trigger={
                  <Button disabled={pending}>
                    <CheckCircle2 /> Revisar y aprobar
                  </Button>
                }
              />
            </>
          )}
          {readOnly && (
            <Button
              variant="outline"
              disabled={pending}
              onClick={() =>
                start(async () => {
                  const r = await createPlanVersion(planId);
                  if (r && !r.ok) toast.error(r.message);
                })
              }
            >
              <CopyPlus /> Crear nueva versión
            </Button>
          )}
        </div>
      </div>

      {/* Pestañas */}
      <div className="-mx-4 overflow-x-auto px-4 sm:mx-0 sm:px-0">
        <div className="flex min-w-max gap-4 border-b border-sand-200" role="tablist">
          <TabButton active={dayTabs.includes(tab)} onClick={() => setTab(lastDay)}>
            Menú
          </TabButton>
          <TabButton active={tab === "recs"} onClick={() => setTab("recs")}>
            Recomendaciones
          </TabButton>
          <TabButton active={tab === "compra"} onClick={() => setTab("compra")}>
            Lista de la compra
          </TabButton>
        </div>
      </div>

      {dayTabs.includes(tab) && days > 1 && (
        <div className="flex flex-wrap gap-1" role="tablist" aria-label="Días del plan">
          {dayTabs.map((d) => (
            <button
              key={d}
              type="button"
              role="tab"
              aria-selected={tab === d}
              onClick={() => {
                setTab(d);
                setLastDay(d);
              }}
              className={cn(
                "min-w-14 rounded-md border px-2.5 py-1 text-xs font-medium",
                tab === d ? "border-ink bg-ink text-white" : "border-sand-200 bg-white text-ink-soft hover:border-sand-300",
              )}
            >
              Día {Number(d) + 1}
            </button>
          ))}
        </div>
      )}

      {dayTabs.includes(tab) && (
        <DayView
          day={Number(tab)}
          meals={meals.filter((m) => m.day_index === Number(tab))}
          targets={targets}
          window={window}
          readOnly={readOnly}
          recipes={recipes}
          onMeal={updateMeal}
          onItem={updateItem}
          onAddItems={(mk, items) => mutate((ms) => ms.map((m) => (m.key === mk ? { ...m, items: [...m.items, ...items] } : m)))}
          onRemoveItem={(mk, ik) => mutate((ms) => ms.map((m) => (m.key === mk ? { ...m, items: m.items.filter((i) => i.key !== ik) } : m)))}
          onCopyDay={(to) =>
            mutate((ms) => [
              ...ms.filter((m) => m.day_index !== to),
              ...ms
                .filter((m) => m.day_index === Number(tab))
                .map((m) => ({ ...m, key: key(), day_index: to, items: m.items.map((i) => ({ ...i, key: key() })) })),
            ])
          }
          days={days}
        />
      )}

      {tab === "recs" && <RecommendationsView recs={recs} readOnly={readOnly} onChange={(r) => (setRecs(r), setDirty(true))} />}

      {tab === "compra" && (
        <div className="overflow-hidden rounded-[var(--radius-card)] border border-sand-200 bg-white">
          <div className="flex flex-wrap items-center justify-between gap-3 border-b border-sand-200 px-4 py-3">
            <div>
              <p className="text-[13px] font-semibold">Lista de la compra · {periodLabel(period)}</p>
              <p className="text-xs text-ink-muted">
                Cantidades totales en crudo, agrupadas por sección{current.repeated ? `; el plan de ${days} días se repite hasta cubrir el periodo` : ""}.
              </p>
            </div>
            <PeriodToggle
              value={period}
              onChange={(p) => {
                setPeriod(p);
                setBlock(0);
              }}
            />
          </div>
          <BlockTabs blocks={blocks} value={block} onChange={setBlock} />
          {shopping.length === 0 ? (
            <p className="p-6 text-center text-xs text-ink-muted">El plan aún no tiene alimentos.</p>
          ) : (
            <div className="grid gap-px bg-sand-200 sm:grid-cols-2">
              {[...new Set(shopping.map((s) => s.category))].map((cat) => (
                <section key={cat} className="bg-white p-4">
                  <h3 className="mb-2 text-xs font-semibold text-ink-soft">{labelOf(FOOD_CATEGORY_OPTIONS, cat)}</h3>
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
      )}
    </div>
  );
}

/** Si el plan es más largo que el periodo: una lista por bloque de días (Días 1–7, 8–14…). */
export function BlockTabs({ blocks, value, onChange }: { blocks: ShoppingBlock[]; value: number; onChange: (i: number) => void }) {
  if (blocks.length < 2) return null;
  return (
    <div className="flex flex-wrap gap-1 border-b border-sand-200 px-4 py-2" role="tablist" aria-label="Días">
      {blocks.map((b, i) => (
        <button
          key={b.from}
          type="button"
          role="tab"
          aria-selected={value === i}
          onClick={() => onChange(i)}
          className={cn("rounded-md border px-2.5 py-1 text-xs font-medium", value === i ? "border-ink bg-ink text-white" : "border-sand-200 text-ink-soft hover:border-sand-300")}
        >
          {b.from === b.to ? `Día ${b.from}` : `Días ${b.from}–${b.to}`}
        </button>
      ))}
    </div>
  );
}

export function PeriodToggle({ value, onChange }: { value: ShoppingPeriod; onChange: (p: ShoppingPeriod) => void }) {
  return (
    <div role="radiogroup" aria-label="Periodo de la lista de la compra" className="inline-flex rounded-lg border border-sand-200 p-0.5">
      {SHOPPING_PERIODS.map((p) => (
        <button
          key={p.key}
          type="button"
          role="radio"
          aria-checked={value === p.key}
          onClick={() => onChange(p.key)}
          className={cn("rounded-md px-3 py-1 text-xs font-medium", value === p.key ? "bg-ink text-white" : "text-ink-muted hover:text-ink")}
        >
          {p.label}
        </button>
      ))}
    </div>
  );
}

function TabButton({ active, onClick, children }: { active: boolean; onClick: () => void; children: React.ReactNode }) {
  return (
    <button
      type="button"
      role="tab"
      aria-selected={active}
      onClick={onClick}
      className={cn("-mb-px border-b-2 py-2 text-[13px] font-medium", active ? "border-ink text-ink" : "border-transparent text-ink-muted hover:text-ink")}
    >
      {children}
    </button>
  );
}

function Delta({ actual, target, unit }: { actual: number; target: number; unit: string }) {
  const dev = deviationPct(actual, target);
  const ok = Math.abs(dev) <= 5;
  return (
    <span className={cn("tabular text-[11px]", ok ? "text-sage-700" : Math.abs(dev) <= 10 ? "text-warning-700" : "text-danger-600")}>
      {Math.round(actual)} / {Math.round(target)} {unit} ({dev > 0 ? "+" : ""}
      {dev} %)
    </span>
  );
}

function DayView({
  day,
  meals,
  targets,
  window,
  readOnly,
  recipes,
  onMeal,
  onItem,
  onAddItems,
  onRemoveItem,
  onCopyDay,
  days,
}: {
  day: number;
  meals: EditorMeal[];
  targets: Targets | null;
  window: string | null;
  readOnly: boolean;
  recipes: RecipeOption[];
  onMeal: (k: string, p: Partial<EditorMeal>) => void;
  onItem: (mk: string, ik: string, p: Partial<EditorItem>) => void;
  onAddItems: (mk: string, items: EditorItem[]) => void;
  onRemoveItem: (mk: string, ik: string) => void;
  onCopyDay: (to: number) => void;
  days: number;
}) {
  const t = totalsFor(meals.flatMap((m) => m.items.map((i) => ({ food: i.food, grams: gramsOf(i) }))));
  const [copyTo, setCopyTo] = useState("");
  return (
    <div className="grid gap-4">
      {targets && (
        <div className="grid grid-cols-2 gap-px overflow-hidden rounded-[var(--radius-card)] border border-sand-200 bg-sand-200 sm:grid-cols-5">
          {(
            [
              ["Energía", t.kcal, targets.targetKcal, "kcal"],
              ["Proteínas", t.protein_g, targets.proteinG, "g"],
              ["Hidratos", t.carbs_g, targets.carbsG, "g"],
              ["Grasas", t.fat_g, targets.fatG, "g"],
              ["Fibra", t.fiber_g, targets.fiberG, "g"],
            ] as const
          ).map(([label, a, tg, unit]) => (
            <div key={label} className="bg-white px-3.5 py-3">
              <p className="text-xs text-ink-muted">{label}</p>
              <p className="tabular mt-1 text-lg font-semibold tracking-tight">
                {Math.round(a)} <span className="text-xs font-normal text-ink-muted">{unit}</span>
              </p>
              <Delta actual={a} target={tg} unit={unit} />
            </div>
          ))}
        </div>
      )}
      {!readOnly && days > 1 && (
        <div className="flex items-center justify-end gap-2 text-xs">
          <span className="text-ink-muted">Copiar este día a</span>
          <Select value={copyTo} onChange={(e) => setCopyTo(e.target.value)} className="h-7 w-28 text-xs" aria-label="Día destino">
            <option value="">Elegir…</option>
            {Array.from({ length: days }, (_, i) => i)
              .filter((i) => i !== day)
              .map((i) => (
                <option key={i} value={i}>
                  Día {i + 1}
                </option>
              ))}
          </Select>
          <Button
            size="sm"
            variant="outline"
            disabled={copyTo === ""}
            onClick={() => {
              onCopyDay(Number(copyTo));
              toast.success(`Día ${day + 1} copiado al día ${Number(copyTo) + 1}. Recuerda guardar.`);
              setCopyTo("");
            }}
          >
            Copiar
          </Button>
        </div>
      )}
      {meals.map((m) => (
        <MealCard
          key={m.key}
          meal={m}
          window={window}
          readOnly={readOnly}
          recipes={recipes}
          onMeal={(p) => onMeal(m.key, p)}
          onItem={(ik, p) => onItem(m.key, ik, p)}
          onAdd={(items) => onAddItems(m.key, items)}
          onRemove={(ik) => onRemoveItem(m.key, ik)}
        />
      ))}
    </div>
  );
}

function outsideWindow(time: string, window: string | null) {
  if (!window || !time) return false;
  const [s, e] = window.split("–");
  const toMin = (x: string) => Number(x.slice(0, 2)) * 60 + Number(x.slice(3, 5));
  const t = toMin(time);
  const start = toMin(s);
  const end = toMin(e);
  return start <= end ? t < start || t > end : t > end && t < start;
}

function MealCard({
  meal,
  window,
  readOnly,
  recipes,
  onMeal,
  onItem,
  onAdd,
  onRemove,
}: {
  meal: EditorMeal;
  window: string | null;
  readOnly: boolean;
  recipes: RecipeOption[];
  onMeal: (p: Partial<EditorMeal>) => void;
  onItem: (ik: string, p: Partial<EditorItem>) => void;
  onAdd: (items: EditorItem[]) => void;
  onRemove: (ik: string) => void;
}) {
  const [adding, setAdding] = useState(false);
  const t = totalsFor(meal.items.map((i) => ({ food: i.food, grams: gramsOf(i) })));
  const outside = outsideWindow(meal.meal_time.slice(0, 5), window);

  return (
    <section className="overflow-hidden rounded-[var(--radius-card)] border border-sand-200 bg-white">
      <header className="flex flex-wrap items-center gap-3 border-b border-sand-200 px-4 py-2.5">
        <Badge>{MEAL_LABEL[meal.slot]}</Badge>
        {readOnly ? (
          <span className="tabular text-[13px] text-ink-muted">{meal.meal_time.slice(0, 5)}</span>
        ) : (
          <Input
            type="time"
            value={meal.meal_time.slice(0, 5)}
            onChange={(e) => onMeal({ meal_time: e.target.value })}
            className="tabular h-7 w-28"
            aria-label={`Hora de ${MEAL_LABEL[meal.slot]}`}
            aria-invalid={outside}
          />
        )}
        {readOnly ? (
          <p className="flex-1 text-[13px] font-medium">{meal.title}</p>
        ) : (
          <Input value={meal.title} onChange={(e) => onMeal({ title: e.target.value })} className="h-7 min-w-40 flex-1 font-medium" aria-label="Título de la comida" />
        )}
        <span className="tabular text-xs text-ink-muted">
          {meal.target_kcal ? <Delta actual={t.kcal} target={Number(meal.target_kcal)} unit="kcal" /> : `${Math.round(t.kcal)} kcal`}
        </span>
      </header>
      {outside && (
        <p className="flex items-center gap-1.5 border-b border-sand-200 bg-danger-50 px-4 py-1.5 text-xs text-danger-600">
          <AlertTriangle className="size-3.5" /> Fuera de la ventana de alimentación ({window})
        </p>
      )}
      {meal.items.length === 0 ? (
        <p className="px-4 py-4 text-xs text-ink-faint">Sin alimentos.</p>
      ) : (
        <table className="w-full text-[13px]">
          <tbody className="divide-y divide-sand-100">
            {meal.items.map((i) => {
              const g = gramsOf(i);
              const f = g / 100;
              return (
                <tr key={i.key}>
                  <td className="py-1.5 pl-4 pr-2">
                    {i.food.name}
                    {i.note && <span className="text-ink-muted"> · {i.note}</span>}
                  </td>
                  <td className="w-24 px-2 py-1.5">
                    {readOnly ? (
                      <span className="tabular">{formatQty(g, i.food)}</span>
                    ) : (
                      <div className="relative">
                        <Input
                          value={i.grams}
                          inputMode="decimal"
                          onChange={(e) => onItem(i.key, { grams: e.target.value })}
                          className="tabular h-7 pr-6"
                          aria-label={`Cantidad (${unitLabel(i.food)}) de ${i.food.name}`}
                          aria-invalid={g <= 0}
                        />
                        <span className="pointer-events-none absolute right-2 top-1/2 -translate-y-1/2 text-xs text-ink-muted">{unitLabel(i.food)}</span>
                      </div>
                    )}
                  </td>
                  <td className="tabular w-20 whitespace-nowrap px-2 py-1.5 text-right">
                    {Math.round(Number(i.food.kcal) * f)} <span className="text-xs text-ink-muted">kcal</span>
                  </td>
                  <td className="tabular hidden w-44 whitespace-nowrap px-2 py-1.5 text-right text-xs text-ink-muted sm:table-cell">
                    P {formatNumber(Number(i.food.protein_g) * f)} g · H {formatNumber(Number(i.food.carbs_g) * f)} g · G {formatNumber(Number(i.food.fat_g) * f)} g
                  </td>
                  <td className="w-10 pr-3 text-right">
                    {!readOnly && (
                      <button type="button" onClick={() => onRemove(i.key)} className="rounded p-1 text-ink-faint hover:bg-danger-50 hover:text-danger-600" aria-label={`Quitar ${i.food.name}`}>
                        <X className="size-3.5" />
                      </button>
                    )}
                  </td>
                </tr>
              );
            })}
          </tbody>
        </table>
      )}
      {!readOnly && (
        <div className="border-t border-sand-200 px-4 py-2">
          {adding ? (
            <div className="grid gap-2 sm:grid-cols-[1fr_auto]">
              <FoodPicker
                onPick={(food) => {
                  onAdd([{ key: key(), food, grams: "100", note: "" }]);
                }}
              />
              <div className="flex gap-2">
                {recipes.length > 0 && (
                  <Select
                    aria-label="Añadir receta"
                    value=""
                    onChange={(e) => {
                      const r = recipes.find((x) => x.id === e.target.value);
                      if (!r) return;
                      onAdd(r.ingredients.map((ing) => ({ key: key(), food: ing.food, grams: qtyText(Number(ing.grams) / r.servings, ing.food), note: ing.note ?? "" })));
                      onMeal({ recipe_id: r.id, title: meal.title === MEAL_LABEL[meal.slot] || !meal.title ? r.name : meal.title });
                    }}
                    className="h-8 w-48"
                  >
                    <option value="">+ Receta (1 ración)…</option>
                    {recipes.map((r) => (
                      <option key={r.id} value={r.id}>
                        {r.name}
                      </option>
                    ))}
                  </Select>
                )}
                <Button size="sm" variant="ghost" onClick={() => setAdding(false)}>
                  Listo
                </Button>
              </div>
            </div>
          ) : (
            <button type="button" onClick={() => setAdding(true)} className="flex items-center gap-1.5 py-1 text-xs font-medium text-ink-muted hover:text-ink">
              <Plus className="size-3.5" /> Añadir alimento o receta {recipes.length > 0 && <ChefHat className="size-3.5" />}
            </button>
          )}
        </div>
      )}
    </section>
  );
}

function ListEditor({ label, values, readOnly, onChange }: { label: string; values: string[]; readOnly: boolean; onChange: (v: string[]) => void }) {
  return (
    <div>
      <p className="mb-2 text-xs font-medium text-ink-soft">{label}</p>
      {readOnly ? (
        <ul className="grid list-disc gap-1 pl-5 text-[13px] text-ink-soft">{values.length ? values.map((v, i) => <li key={i}>{v}</li>) : <li className="list-none text-ink-faint">—</li>}</ul>
      ) : (
        <Textarea value={values.join("\n")} onChange={(e) => onChange(e.target.value.split("\n"))} className="min-h-24" aria-label={label} placeholder="Una por línea" />
      )}
    </div>
  );
}

function RecommendationsView({ recs, readOnly, onChange }: { recs: Recs; readOnly: boolean; onChange: (r: Recs) => void }) {
  return (
    <div className="grid gap-5 rounded-[var(--radius-card)] border border-sand-200 bg-white p-4">
      <div>
        <p className="mb-2 text-xs font-medium text-ink-soft">Hidratación</p>
        {readOnly ? <p className="text-[13px] text-ink-soft">{recs.hidratacion || "—"}</p> : <Textarea value={recs.hidratacion} onChange={(e) => onChange({ ...recs, hidratacion: e.target.value })} className="min-h-16" aria-label="Hidratación" />}
      </div>
      <div className="grid gap-5 sm:grid-cols-2">
        <ListEditor label="Hábitos" values={recs.habitos} readOnly={readOnly} onChange={(v) => onChange({ ...recs, habitos: v })} />
        <ListEditor label="Organización alimentaria" values={recs.organizacion} readOnly={readOnly} onChange={(v) => onChange({ ...recs, organizacion: v })} />
      </div>
      <div>
        <p className="mb-1 text-xs font-medium text-ink-soft">Suplementación</p>
        <p className="mb-2 text-[11px] text-ink-faint">Solo si está justificada. Debe valorarla el profesional antes de recomendarla.</p>
        {recs.suplementacion.length === 0 && <p className="text-[13px] text-ink-faint">Ninguna.</p>}
        <ul className="grid gap-2">
          {recs.suplementacion.map((s, i) => (
            <li key={i} className="grid gap-2 sm:grid-cols-[200px_1fr_auto]">
              {readOnly ? (
                <>
                  <span className="text-[13px] font-medium">{s.nombre}</span>
                  <span className="text-[13px] text-ink-soft">{s.motivo}</span>
                </>
              ) : (
                <>
                  <Input value={s.nombre} onChange={(e) => onChange({ ...recs, suplementacion: recs.suplementacion.map((x, j) => (j === i ? { ...x, nombre: e.target.value } : x)) })} aria-label="Suplemento" />
                  <Input value={s.motivo} onChange={(e) => onChange({ ...recs, suplementacion: recs.suplementacion.map((x, j) => (j === i ? { ...x, motivo: e.target.value } : x)) })} aria-label="Motivo" />
                  <Button size="icon" variant="ghost" aria-label="Quitar suplemento" onClick={() => onChange({ ...recs, suplementacion: recs.suplementacion.filter((_, j) => j !== i) })}>
                    <X />
                  </Button>
                </>
              )}
            </li>
          ))}
        </ul>
        {!readOnly && (
          <Button size="sm" variant="ghost" className="mt-2" onClick={() => onChange({ ...recs, suplementacion: [...recs.suplementacion, { nombre: "", motivo: "" }] })}>
            <Plus /> Añadir suplemento
          </Button>
        )}
      </div>
      <div>
        <p className="mb-2 text-xs font-medium text-ink-soft">Observaciones</p>
        {readOnly ? <p className="text-[13px] text-ink-soft">{recs.observaciones || "—"}</p> : <Textarea value={recs.observaciones} onChange={(e) => onChange({ ...recs, observaciones: e.target.value })} className="min-h-16" aria-label="Observaciones" />}
      </div>
      {!readOnly && <Alert tone="info">Las recomendaciones propuestas por la IA son un punto de partida: revísalas y adáptalas antes de aprobar el plan.</Alert>}
    </div>
  );
}
