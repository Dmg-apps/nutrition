"use client";

import { Plus, Trash2, X } from "lucide-react";
import { useState, useTransition } from "react";
import { toast } from "sonner";
import { saveFixedMeals } from "@/app/actions/patients";
import type { FoodHit } from "@/app/actions/recipes";
import { FoodPicker } from "@/components/recipes/recipe-form";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Input, Select } from "@/components/ui/form";
import { Switch } from "@/components/ui/switch";
import { MEAL_SLOTS, sortBySlot, type FixedMeal, type FixedMealRequest } from "@/lib/diet/fixed-meals";
import { MEAL_LABEL, type MealSlot } from "@/lib/nutrition/schedule";
import { fromDisplayQty, qtyText } from "@/lib/nutrition/units";

interface EditorItem {
  key: string;
  food_id: string;
  name: string;
  /** Cantidad en la unidad del alimento (g o ml). */
  grams: string;
  kcal: number | null;
  unit: "g" | "ml";
  density_g_ml: number;
}
interface EditorMeal {
  key: string;
  slot: MealSlot;
  title: string;
  exact: boolean;
  items: EditorItem[];
}

let seq = 0;
const key = () => `k${++seq}`;
const num = (v: string) => Number(v.replace(",", "."));
const gramsOf = (i: EditorItem) => fromDisplayQty(num(i.grams), i);

/** Comidas fijas en la ficha: el generador de dietas las pone siempre en ese momento del día. */
export function FixedMealsEditor({
  patientId,
  initial,
  foods,
  requests,
  autoCreate,
}: {
  patientId: string;
  /** Viene de «Crear comida fija» en la solicitud del paciente: abre ya el borrador de ese momento del día. */
  autoCreate?: MealSlot;
  initial: FixedMeal[];
  /** Datos actuales de los alimentos guardados (energía y unidad). */
  foods: Record<string, { kcal: number; unit: string; density_g_ml: number }>;
  requests: FixedMealRequest[];
}) {
  const [meals, setMeals] = useState<EditorMeal[]>(() => {
    const saved: EditorMeal[] = sortBySlot(initial).map((m) => ({
      key: key(),
      slot: m.slot,
      title: m.title,
      exact: m.exact,
      items: m.items.map((i) => {
        const f = foods[i.food_id];
        const meta = { unit: (f?.unit === "ml" ? "ml" : "g") as "g" | "ml", density_g_ml: f ? Number(f.density_g_ml) : 1 };
        return { key: key(), food_id: i.food_id, name: i.name, grams: qtyText(i.grams, meta), kcal: f ? Number(f.kcal) : null, ...meta };
      }),
    }));
    const req = autoCreate ? requests.find((r) => r.slot === autoCreate) : undefined;
    if (req && !saved.some((m) => m.slot === req.slot)) saved.push({ key: key(), slot: req.slot, title: req.description.slice(0, 120), exact: false, items: [] });
    return sortBySlot(saved);
  });
  const [dirty, setDirty] = useState(() => !!autoCreate && requests.some((r) => r.slot === autoCreate) && !initial.some((m) => m.slot === autoCreate));
  const [pending, start] = useTransition();
  const used = new Set(meals.map((m) => m.slot));
  const free = MEAL_SLOTS.filter((s) => !used.has(s));

  const update = (k: string, fn: (m: EditorMeal) => EditorMeal) => {
    setMeals((ms) => ms.map((m) => (m.key === k ? fn(m) : m)));
    setDirty(true);
  };

  const addMeal = (slot: MealSlot, title = "") => {
    setMeals((ms) => sortBySlot([...ms, { key: key(), slot, title, exact: false, items: [] }]));
    setDirty(true);
  };

  const save = () =>
    start(async () => {
      const payload = meals.map((m) => ({
        slot: m.slot,
        title: m.title.trim(),
        exact: m.exact,
        items: m.items.map((i) => ({
          food_id: i.food_id,
          name: i.name,
          grams: Math.round(gramsOf(i) * 10) / 10,
          unit: i.unit,
          density_g_ml: i.density_g_ml,
        })),
      }));
      const r = await saveFixedMeals(patientId, payload);
      (r.ok ? toast.success : toast.error)(r.message);
      if (r.ok) setDirty(false);
    });

  return (
    <div className="grid gap-3">
      {requests.length > 0 && (
        <div className="rounded-lg border border-warning-700/25 bg-warning-50/50 px-3 py-2 text-[13px]">
          <p className="mb-1 text-xs font-medium text-warning-700">El paciente ha pedido desde su portal:</p>
          <ul className="grid gap-1">
            {sortBySlot(requests).map((r) => (
              <li key={r.slot} className="flex flex-wrap items-center gap-2">
                <Badge>{MEAL_LABEL[r.slot]}</Badge>
                <span>{r.description}</span>
                {!used.has(r.slot) && (
                  <button type="button" onClick={() => addMeal(r.slot, r.description.slice(0, 120))} className="text-xs font-medium text-ink underline-offset-2 hover:underline">
                    Crear esta comida fija
                  </button>
                )}
              </li>
            ))}
          </ul>
        </div>
      )}

      {meals.length === 0 && <p className="text-[13px] text-ink-faint">Sin comidas fijas. El generador propondrá todas las comidas.</p>}

      {meals.map((m) => {
        const kcal = m.items.reduce((a, i) => a + (i.kcal != null ? (i.kcal * gramsOf(i)) / 100 : 0), 0);
        return (
          <section key={m.key} className="rounded-lg border border-sand-200">
            <header className="flex flex-wrap items-center gap-2 border-b border-sand-200 px-3 py-2">
              <Select
                aria-label="Momento del día"
                value={m.slot}
                onChange={(e) => update(m.key, (x) => ({ ...x, slot: e.target.value as MealSlot }))}
                className="h-7 w-36"
              >
                {MEAL_SLOTS.filter((s) => s === m.slot || !used.has(s)).map((s) => (
                  <option key={s} value={s}>
                    {MEAL_LABEL[s]}
                  </option>
                ))}
              </Select>
              <Input
                aria-label="Nombre de la comida"
                value={m.title}
                placeholder="p. ej. Café con leche y tostadas"
                onChange={(e) => update(m.key, (x) => ({ ...x, title: e.target.value }))}
                className="h-7 min-w-48 flex-1"
                maxLength={120}
              />
              {kcal > 0 && <span className="tabular text-xs text-ink-muted">{Math.round(kcal)} kcal</span>}
              <button
                type="button"
                onClick={() => {
                  setMeals((ms) => ms.filter((x) => x.key !== m.key));
                  setDirty(true);
                }}
                className="rounded p-1 text-ink-faint hover:bg-danger-50 hover:text-danger-600"
                aria-label={`Quitar comida fija de ${MEAL_LABEL[m.slot]}`}
              >
                <Trash2 className="size-3.5" />
              </button>
            </header>
            <div className="grid gap-2 px-3 py-2">
              {m.items.length > 0 && (
                <ul className="grid gap-1">
                  {m.items.map((i) => (
                    <li key={i.key} className="flex items-center gap-2 text-[13px]">
                      <span className="flex-1">{i.name}</span>
                      <div className="relative w-24">
                        <Input
                          value={i.grams}
                          inputMode="decimal"
                          aria-label={`Cantidad (${i.unit}) de ${i.name}`}
                          aria-invalid={!(num(i.grams) > 0)}
                          onChange={(e) => update(m.key, (x) => ({ ...x, items: x.items.map((y) => (y.key === i.key ? { ...y, grams: e.target.value } : y)) }))}
                          className="tabular h-7 pr-6"
                        />
                        <span className="pointer-events-none absolute right-2 top-1/2 -translate-y-1/2 text-xs text-ink-muted">{i.unit}</span>
                      </div>
                      <button
                        type="button"
                        onClick={() => update(m.key, (x) => ({ ...x, items: x.items.filter((y) => y.key !== i.key) }))}
                        className="rounded p-1 text-ink-faint hover:bg-danger-50 hover:text-danger-600"
                        aria-label={`Quitar ${i.name}`}
                      >
                        <X className="size-3.5" />
                      </button>
                    </li>
                  ))}
                </ul>
              )}
              <FoodPicker
                onPick={(f: FoodHit) =>
                  update(m.key, (x) =>
                    x.items.some((y) => y.food_id === f.id)
                      ? x
                      : { ...x, items: [...x.items, { key: key(), food_id: f.id, name: f.name, grams: "100", kcal: Number(f.kcal), unit: f.unit === "ml" ? "ml" : "g", density_g_ml: Number(f.density_g_ml) || 1 }] },
                  )
                }
              />
              <div className="flex items-start gap-3 pt-1">
                <Switch id={`exact_${m.key}`} checked={m.exact} onCheckedChange={(v) => update(m.key, (x) => ({ ...x, exact: v }))} />
                <label htmlFor={`exact_${m.key}`} className="text-[13px] leading-snug text-ink-soft">
                  Respetar estas cantidades exactas
                  <span className="block text-[11px] text-ink-faint">
                    {m.exact
                      ? "Se usarán estos gramos tal cual; el resto de comidas se ajusta para cuadrar el total del día."
                      : "Se mantienen los alimentos y se ajustan las cantidades a las kcal que le tocan a esa comida."}
                  </span>
                </label>
              </div>
            </div>
          </section>
        );
      })}

      <div className="flex flex-wrap gap-2">
        {free.length > 0 && (
          <Button size="sm" variant="outline" onClick={() => addMeal(free[0])}>
            <Plus className="size-3.5" /> Añadir comida fija
          </Button>
        )}
        {dirty && (
          <Button size="sm" disabled={pending} onClick={save}>
            {pending ? "Guardando…" : "Guardar comidas fijas"}
          </Button>
        )}
      </div>
    </div>
  );
}
