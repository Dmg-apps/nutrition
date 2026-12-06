"use client";

import { fromDisplayQty, unitLabel } from "@/lib/nutrition/units";
import { GripVertical, ImagePlus, Plus, Search, Trash2 } from "lucide-react";
import Link from "next/link";
import { useEffect, useMemo, useRef, useState, useTransition } from "react";
import { searchFoods, type FoodHit } from "@/app/actions/recipes";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { CheckboxPill, Field, FormSection, Input, Textarea } from "@/components/ui/form";
import { Alert } from "@/components/ui/misc";
import { useFormAction } from "@/hooks/use-form-action";
import { DIET_LABEL_TEXT, deriveDietLabels, divide, energySplit, recipeAllergens, rounded, totalsFor } from "@/lib/nutrition/recipes";
import { ALLERGEN_OPTIONS, labelOf } from "@/lib/patients/constants";
import { MEAL_TYPE_OPTIONS, SUGGESTED_TAGS } from "@/lib/recipes/constants";
import { cn, formatNumber } from "@/lib/utils";
import type { ActionState } from "@/lib/validation";
import { NewFoodDialog } from "@/components/recipes/food-form";

export interface EditableIngredient {
  key: string;
  food: FoodHit;
  grams: string;
  note: string;
}

export interface RecipeFormValues {
  name: string;
  meal_types: string[];
  servings: number;
  prep_minutes: number | null;
  instructions: string | null;
  notes: string | null;
  tags: string[];
  photoUrl: string | null;
  ingredients: EditableIngredient[];
}

const parseGrams = (g: string) => {
  const n = Number(g.replace(",", "."));
  return Number.isFinite(n) && n > 0 ? n : 0;
};
/** Gramos reales de un ingrediente (la cantidad se escribe en g o en ml según el alimento). */
const gramsOf = (i: { grams: string; food: FoodHit }) => fromDisplayQty(parseGrams(i.grams), i.food);

export function RecipeForm({
  action,
  initial,
  cancelHref,
  submitLabel,
}: {
  action: (prev: ActionState, fd: FormData) => Promise<ActionState>;
  initial?: RecipeFormValues;
  cancelHref: string;
  submitLabel: string;
}) {
  const [state, onSubmit, pending] = useFormAction(action);
  const e = state.fieldErrors ?? {};
  const [ingredients, setIngredients] = useState<EditableIngredient[]>(initial?.ingredients ?? []);
  const [servings, setServings] = useState(String(initial?.servings ?? 1));
  const [tags, setTags] = useState(initial?.tags.join(", ") ?? "");
  const [photoPreview, setPhotoPreview] = useState<string | null>(initial?.photoUrl ?? null);
  const [removePhoto, setRemovePhoto] = useState(false);

  const calcInput = ingredients.map((i) => ({ grams: gramsOf(i), food: i.food }));
  const total = totalsFor(calcInput);
  const nServ = Math.max(1, Math.round(Number(servings) || 1));
  const perServing = rounded(divide(total, nServ));
  const split = energySplit(total);
  const labels = deriveDietLabels(calcInput.filter((i) => i.grams > 0));
  const allergens = recipeAllergens(calcInput);

  function addFood(food: FoodHit) {
    setIngredients((list) => [...list, { key: crypto.randomUUID(), food, grams: "100", note: "" }]);
  }
  function update(key: string, patch: Partial<EditableIngredient>) {
    setIngredients((list) => list.map((i) => (i.key === key ? { ...i, ...patch } : i)));
  }
  function move(from: number, to: number) {
    setIngredients((list) => {
      if (to < 0 || to >= list.length) return list;
      const next = [...list];
      const [item] = next.splice(from, 1);
      next.splice(to, 0, item);
      return next;
    });
  }
  function addTag(t: string) {
    const current = tags.split(",").map((x) => x.trim()).filter(Boolean);
    if (!current.includes(t)) setTags([...current, t].join(", "));
  }

  const payload = JSON.stringify(ingredients.map((i) => ({ food_id: i.food.id, grams: Math.round(gramsOf(i) * 10) / 10, note: i.note })));
  const ingredientError = e.ingredients?.[0] ?? Object.entries(e).find(([k]) => k.startsWith("ingredients."))?.[1]?.[0];

  return (
    <form onSubmit={onSubmit} className="grid" noValidate encType="multipart/form-data">
      {state.message && !state.ok && <Alert tone="danger" className="mb-6">{state.message}</Alert>}
      <input type="hidden" name="ingredients" value={payload} />

      <FormSection title="Información" description="Nombre, momento del día y raciones.">
        <Field label="Nombre de la receta *" htmlFor="r_name" error={e.name}>
          <Input id="r_name" name="name" defaultValue={initial?.name} aria-invalid={!!e.name} placeholder="p. ej. Bowl de lentejas con verduras asadas" />
        </Field>
        <div>
          <p className="mb-2 text-xs font-medium text-ink-soft">Categoría</p>
          <div className="flex flex-wrap gap-1.5">
            {MEAL_TYPE_OPTIONS.map((m) => (
              <CheckboxPill key={m.value} name="meal_types" value={m.value} label={m.label} defaultChecked={initial?.meal_types.includes(m.value)} />
            ))}
          </div>
        </div>
        <div className="grid gap-4 sm:grid-cols-3">
          <Field label="Raciones *" htmlFor="r_servings" error={e.servings}>
            <Input id="r_servings" name="servings" inputMode="numeric" value={servings} onChange={(ev) => setServings(ev.target.value)} />
          </Field>
          <Field label="Tiempo (minutos)" htmlFor="r_prep" error={e.prep_minutes}>
            <Input id="r_prep" name="prep_minutes" inputMode="numeric" defaultValue={initial?.prep_minutes ?? ""} />
          </Field>
        </div>
      </FormSection>

      <FormSection
        title="Ingredientes"
        description="Busca en la base de alimentos e indica los gramos (peso en crudo salvo que el alimento diga «cocido»)."
      >
        <FoodPicker onPick={addFood} />
        {ingredientError && <p className="text-[11px] font-medium text-danger-600" role="alert">{ingredientError}</p>}
        {ingredients.length > 0 && (
          <div className="overflow-x-auto rounded-[var(--radius-card)] border border-sand-200">
            <table className="w-full min-w-[620px] text-[13px]">
              <thead className="border-b border-sand-200 bg-sand-50/60 text-left text-xs text-ink-muted">
                <tr>
                  <th className="w-8" />
                  <th className="py-2 pr-3 font-medium">Alimento</th>
                  <th className="w-24 px-2 py-2 font-medium">Cantidad</th>
                  <th className="px-2 py-2 font-medium">Nota</th>
                  <th className="w-16 px-2 py-2 text-right font-medium">kcal</th>
                  <th className="w-32 whitespace-nowrap px-2 py-2 text-right font-medium">P · H · G</th>
                  <th className="w-10" />
                </tr>
              </thead>
              <tbody className="divide-y divide-sand-200">
                {ingredients.map((ing, idx) => {
                  const g = gramsOf(ing);
                  const f = g / 100;
                  return (
                    <tr key={ing.key}>
                      <td className="pl-2 text-ink-faint">
                        <div className="flex flex-col">
                          <button type="button" onClick={() => move(idx, idx - 1)} className="leading-none hover:text-ink" aria-label="Subir">
                            ▲
                          </button>
                          <GripVertical className="size-3 self-center" aria-hidden />
                          <button type="button" onClick={() => move(idx, idx + 1)} className="leading-none hover:text-ink" aria-label="Bajar">
                            ▼
                          </button>
                        </div>
                      </td>
                      <td className="py-2 pr-3">
                        <p className="font-medium">{ing.food.name}</p>
                        <p className="text-[11px] text-ink-faint">
                          {ing.food.source === "usda_sr28" ? "USDA SR28" : "Alimento propio"}
                          {ing.food.allergens.length > 0 && ` · ${ing.food.allergens.map((a) => labelOf(ALLERGEN_OPTIONS, a)).join(", ")}`}
                        </p>
                      </td>
                      <td className="px-2 py-2">
                        <div className="relative">
                          <Input
                            aria-label={`Cantidad (${unitLabel(ing.food)}) de ${ing.food.name}`}
                            inputMode="decimal"
                            value={ing.grams}
                            onChange={(ev) => update(ing.key, { grams: ev.target.value })}
                            aria-invalid={g <= 0}
                            className="tabular h-8 pr-7"
                          />
                          <span className="pointer-events-none absolute right-2 top-1/2 -translate-y-1/2 text-xs text-ink-muted">{unitLabel(ing.food)}</span>
                        </div>
                      </td>
                      <td className="px-2 py-2">
                        <Input
                          aria-label={`Nota de ${ing.food.name}`}
                          value={ing.note}
                          onChange={(ev) => update(ing.key, { note: ev.target.value })}
                          placeholder="p. ej. 1 cucharada"
                          className="h-8"
                        />
                      </td>
                      <td className="tabular px-2 py-2 text-right">{Math.round(Number(ing.food.kcal) * f)}</td>
                      <td className="tabular whitespace-nowrap px-2 py-2 text-right text-xs text-ink-muted">
                        {formatNumber(Number(ing.food.protein_g) * f)} · {formatNumber(Number(ing.food.carbs_g) * f)} · {formatNumber(Number(ing.food.fat_g) * f)}
                      </td>
                      <td className="px-2 py-2 text-right">
                        <button
                          type="button"
                          onClick={() => setIngredients((l) => l.filter((x) => x.key !== ing.key))}
                          className="rounded p-1.5 text-ink-faint hover:bg-danger-50 hover:text-danger-600"
                          aria-label={`Quitar ${ing.food.name}`}
                        >
                          <Trash2 className="size-3.5" />
                        </button>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}

        <div className="grid gap-px overflow-hidden rounded-[var(--radius-card)] border border-sand-200 bg-sand-200 sm:grid-cols-2" aria-live="polite">
          <div className="bg-white p-4">
            <p className="text-xs text-ink-muted">Por ración ({nServ} {nServ === 1 ? "ración" : "raciones"})</p>
            <p className="tabular mt-1 text-2xl font-semibold tracking-tight">
              {perServing.kcal} <span className="text-sm font-normal text-ink-muted">kcal</span>
            </p>
            <div className="tabular mt-2 grid grid-cols-4 gap-2 text-xs">
              <Macro label="Proteínas" value={perServing.protein_g} />
              <Macro label="Hidratos" value={perServing.carbs_g} />
              <Macro label="Grasas" value={perServing.fat_g} />
              <Macro label="Fibra" value={perServing.fiber_g} />
            </div>
          </div>
          <div className="bg-white p-4">
            <p className="text-xs text-ink-muted">Reparto energético · receta completa {Math.round(total.kcal)} kcal, {Math.round(total.grams)} g</p>
            <div className="mt-3 flex h-2 overflow-hidden rounded-full bg-sand-100">
              <span className="bg-sage-700" style={{ width: `${split.protein}%` }} />
              <span className="bg-sage-400" style={{ width: `${split.carbs}%` }} />
              <span className="bg-sage-200" style={{ width: `${split.fat}%` }} />
            </div>
            <p className="tabular mt-2 text-[11px] text-ink-muted">
              Proteínas {split.protein} % · Hidratos {split.carbs} % · Grasas {split.fat} %
            </p>
            <div className="mt-2 flex flex-wrap gap-1">
              {labels.map((l) => (
                <Badge key={l} tone="sage">
                  {DIET_LABEL_TEXT[l]}
                </Badge>
              ))}
              {allergens.map((a) => (
                <Badge key={a} tone="danger">
                  {labelOf(ALLERGEN_OPTIONS, a)}
                </Badge>
              ))}
            </div>
          </div>
        </div>
      </FormSection>

      <FormSection title="Preparación">
        <Field label="Pasos" htmlFor="r_instructions" error={e.instructions} hint="Un paso por línea.">
          <Textarea id="r_instructions" name="instructions" defaultValue={initial?.instructions ?? ""} className="min-h-40" />
        </Field>
        <Field label="Notas para el profesional" htmlFor="r_notes" error={e.notes}>
          <Textarea id="r_notes" name="notes" defaultValue={initial?.notes ?? ""} className="min-h-16" />
        </Field>
      </FormSection>

      <FormSection title="Etiquetas y foto" description="Las etiquetas dietéticas (vegana, sin gluten, alta en proteína…) se calculan solas.">
        <Field label="Etiquetas propias" htmlFor="r_tags" error={e.tags} hint="Separadas por comas.">
          <Input id="r_tags" name="tags" value={tags} onChange={(ev) => setTags(ev.target.value)} />
        </Field>
        <div className="-mt-2 flex flex-wrap gap-1">
          {SUGGESTED_TAGS.map((t) => (
            <button key={t} type="button" onClick={() => addTag(t)} className="rounded border border-dashed border-sand-300 px-1.5 py-0.5 text-[11px] text-ink-muted hover:border-sand-300 hover:text-ink">
              + {t}
            </button>
          ))}
        </div>
        <Field label="Fotografía (opcional)" htmlFor="r_photo" error={e.photo} hint="JPG, PNG o WebP, máximo 5 MB. Se guarda de forma privada.">
          <div className="flex items-center gap-4">
            <div className="flex size-20 shrink-0 items-center justify-center overflow-hidden rounded-lg border border-sand-200 bg-sand-50">
              {photoPreview && !removePhoto ? (
                // eslint-disable-next-line @next/next/no-img-element
                <img src={photoPreview} alt="Vista previa" className="size-full object-cover" />
              ) : (
                <ImagePlus className="size-5 text-ink-faint" aria-hidden />
              )}
            </div>
            <div className="grid gap-2">
              <input
                id="r_photo"
                name="photo"
                type="file"
                accept="image/jpeg,image/png,image/webp"
                onChange={(ev) => {
                  const file = ev.target.files?.[0];
                  setRemovePhoto(false);
                  setPhotoPreview(file ? URL.createObjectURL(file) : (initial?.photoUrl ?? null));
                }}
                className="text-xs file:mr-3 file:h-7 file:rounded-md file:border file:border-sand-200 file:bg-white file:px-2.5 file:text-xs file:font-medium"
              />
              {initial?.photoUrl && (
                <label className="flex items-center gap-2 text-xs text-ink-muted">
                  <input type="checkbox" name="remove_photo" checked={removePhoto} onChange={(ev) => setRemovePhoto(ev.target.checked)} />
                  Quitar la foto actual
                </label>
              )}
            </div>
          </div>
        </Field>
      </FormSection>

      <div className="sticky bottom-0 z-10 -mx-4 flex items-center justify-end gap-2 border-t border-sand-200 bg-white/95 px-4 py-3 backdrop-blur sm:-mx-6 sm:px-6 lg:-mx-8 lg:px-8">
        <Button variant="outline" asChild>
          <Link href={cancelHref}>Cancelar</Link>
        </Button>
        <Button type="submit" disabled={pending}>
          {pending ? "Guardando…" : submitLabel}
        </Button>
      </div>
    </form>
  );
}

function Macro({ label, value }: { label: string; value: number }) {
  return (
    <div>
      <p className="text-[11px] text-ink-faint">{label}</p>
      <p className="font-medium">{formatNumber(value)} g</p>
    </div>
  );
}

/** Buscador de alimentos con teclado (↑ ↓ ↵). */
export function FoodPicker({ onPick }: { onPick: (f: FoodHit) => void }) {
  const [q, setQ] = useState("");
  const [creating, setCreating] = useState<string | null>(null);
  const [hits, setHits] = useState<FoodHit[]>([]);
  const [open, setOpen] = useState(false);
  const [active, setActive] = useState(0);
  const [loading, start] = useTransition();
  const inputRef = useRef<HTMLInputElement>(null);
  const closeTimer = useRef<ReturnType<typeof setTimeout> | null>(null);

  function openList() {
    if (closeTimer.current) clearTimeout(closeTimer.current);
    setOpen(true);
  }

  useEffect(() => {
    const t = setTimeout(() => {
      start(async () => {
        const r = await searchFoods(q);
        setHits(r);
        setActive(0);
      });
    }, 150);
    return () => clearTimeout(t);
  }, [q]);

  const visible = useMemo(() => (q.trim().length >= 2 ? hits : []), [q, hits]);

  function pick(f: FoodHit | undefined) {
    if (!f) return;
    onPick(f);
    setQ("");
    setOpen(false);
    inputRef.current?.focus();
  }

  return (
    <div className="relative">
      <Search className="pointer-events-none absolute left-2.5 top-1/2 size-3.5 -translate-y-1/2 text-ink-faint" aria-hidden />
      <Input
        ref={inputRef}
        value={q}
        onChange={(ev) => {
          setQ(ev.target.value);
          openList();
        }}
        onFocus={openList}
        onBlur={() => {
          closeTimer.current = setTimeout(() => setOpen(false), 150);
        }}
        onKeyDown={(ev) => {
          if (ev.key === "ArrowDown") {
            ev.preventDefault();
            setActive((a) => Math.min(visible.length - 1, a + 1));
          } else if (ev.key === "ArrowUp") {
            ev.preventDefault();
            setActive((a) => Math.max(0, a - 1));
          } else if (ev.key === "Enter") {
            ev.preventDefault();
            pick(visible[active]);
          }
        }}
        placeholder="Añadir ingrediente: escribe al menos 2 letras (p. ej. «lentejas»)"
        className="pl-8"
        role="combobox"
        aria-expanded={open && visible.length > 0}
        aria-controls="food-results"
        aria-label="Buscar alimento"
      />
      {open && q.trim().length >= 2 && (
        <div id="food-results" role="listbox" className="absolute z-20 mt-1 max-h-72 w-full overflow-y-auto rounded-lg border border-sand-200 bg-white p-1 shadow-[var(--shadow-pop)]">
          {loading && visible.length === 0 ? (
            <p className="px-3 py-3 text-xs text-ink-muted">Buscando…</p>
          ) : visible.length === 0 ? (
            <p className="px-3 py-3 text-xs text-ink-muted">
              Sin resultados.{" "}
              <button
                type="button"
                onMouseDown={(ev) => ev.preventDefault()}
                onClick={() => {
                  setCreating(q.trim());
                  setOpen(false);
                }}
                className="font-medium text-ink underline-offset-2 hover:underline"
              >
                Crear «{q.trim()}» como alimento nuevo
              </button>
            </p>
          ) : (
            visible.map((f, i) => (
              <button
                key={f.id}
                type="button"
                role="option"
                aria-selected={i === active}
                onMouseMove={() => setActive(i)}
                onMouseDown={(ev) => ev.preventDefault()}
                onClick={() => pick(f)}
                className={cn("flex w-full items-center gap-3 rounded-md px-2.5 py-2 text-left text-[13px]", i === active && "bg-sand-100")}
              >
                <Plus className="size-3.5 text-ink-faint" aria-hidden />
                <span className="flex-1 truncate">{f.name}</span>
                <span className="tabular text-[11px] text-ink-faint">
                  {Math.round(Number(f.kcal))} kcal · P {formatNumber(Number(f.protein_g))} · H {formatNumber(Number(f.carbs_g))} · G{" "}
                  {formatNumber(Number(f.fat_g))}
                </span>
                {f.clinic_id && <Badge>Propio</Badge>}
              </button>
            ))
          )}
          {visible.length > 0 && (
            <button
              type="button"
              onMouseDown={(ev) => ev.preventDefault()}
              onClick={() => {
                setCreating(q.trim());
                setOpen(false);
              }}
              className="mt-1 flex w-full items-center gap-3 rounded-md border-t border-sand-100 px-2.5 py-2 text-left text-xs text-ink-muted hover:bg-sand-100 hover:text-ink"
            >
              <Plus className="size-3.5" aria-hidden /> ¿No está? Crear «{q.trim()}» como alimento nuevo
            </button>
          )}
        </div>
      )}
      <NewFoodDialog
        open={creating !== null}
        name={creating ?? ""}
        onOpenChange={(v) => !v && setCreating(null)}
        onCreated={(f) => {
          onPick(f);
          setQ("");
        }}
      />
    </div>
  );
}
