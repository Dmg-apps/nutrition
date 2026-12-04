"use client";

import { useEffect, useRef } from "react";
import { toast } from "sonner";
import { createFood } from "@/app/actions/recipes";
import { Button } from "@/components/ui/button";
import { CheckboxPill, Field, Input, Select } from "@/components/ui/form";
import { Alert } from "@/components/ui/misc";
import { useFormAction } from "@/hooks/use-form-action";
import { ALLERGEN_OPTIONS } from "@/lib/patients/constants";
import { FOOD_CATEGORY_OPTIONS, FOOD_ORIGIN_OPTIONS } from "@/lib/recipes/constants";

export function FoodForm() {
  const [state, onSubmit, pending] = useFormAction(createFood);
  const ref = useRef<HTMLFormElement>(null);
  const e = state.fieldErrors ?? {};
  useEffect(() => {
    if (state.ok && state.message) {
      toast.success(state.message);
      ref.current?.reset();
    }
  }, [state]);

  const num = (name: string, label: string, required = false) => (
    <Field label={`${label}${required ? " *" : ""}`} htmlFor={`f_${name}`} error={e[name]}>
      <Input id={`f_${name}`} name={name} inputMode="decimal" aria-invalid={!!e[name]} />
    </Field>
  );

  return (
    <form ref={ref} onSubmit={onSubmit} className="grid gap-4" noValidate>
      {state.message && !state.ok && <Alert tone="danger">{state.message}</Alert>}
      <div className="grid gap-4 sm:grid-cols-3">
        <Field label="Nombre *" htmlFor="f_name" error={e.name} className="sm:col-span-3">
          <Input id="f_name" name="name" placeholder="p. ej. Pan de espelta de mi panadería" aria-invalid={!!e.name} />
        </Field>
        <Field label="Categoría *" htmlFor="f_category" error={e.category}>
          <Select id="f_category" name="category" defaultValue="otros">
            {FOOD_CATEGORY_OPTIONS.map((c) => (
              <option key={c.value} value={c.value}>
                {c.label}
              </option>
            ))}
          </Select>
        </Field>
        <Field label="Origen *" htmlFor="f_origin" error={e.origin} hint="Para calcular si es vegano/vegetariano.">
          <Select id="f_origin" name="origin" defaultValue="vegetal">
            {FOOD_ORIGIN_OPTIONS.map((c) => (
              <option key={c.value} value={c.value}>
                {c.label}
              </option>
            ))}
          </Select>
        </Field>
        <Field label="Se mide en" htmlFor="f_unit" hint="Las bebidas y aceites se muestran en ml (1 ml ≈ 1 g).">
          <Select id="f_unit" name="unit" defaultValue="g">
            <option value="g">Gramos (g)</option>
            <option value="ml">Mililitros (ml)</option>
          </Select>
        </Field>
      </div>
      <p className="text-xs font-medium text-ink-soft">Valores por 100 g o 100 ml (copia la etiqueta nutricional)</p>
      <div className="grid grid-cols-2 gap-4 sm:grid-cols-4">
        {num("kcal", "Energía (kcal)", true)}
        {num("protein_g", "Proteínas (g)", true)}
        {num("carbs_g", "Hidratos (g)", true)}
        {num("sugars_g", "de los cuales azúcares")}
        {num("fat_g", "Grasas (g)", true)}
        {num("sat_fat_g", "de las cuales saturadas")}
        {num("fiber_g", "Fibra (g)")}
        {num("salt_g", "Sal (g)")}
      </div>
      <div>
        <p className="mb-2 text-xs font-medium text-ink-soft">Alérgenos</p>
        <div className="flex flex-wrap gap-1.5">
          {ALLERGEN_OPTIONS.map((a) => (
            <CheckboxPill key={a.value} name="allergens" value={a.value} label={a.label} />
          ))}
        </div>
      </div>
      <div className="flex justify-end">
        <Button type="submit" disabled={pending}>
          {pending ? "Guardando…" : "Añadir alimento"}
        </Button>
      </div>
    </form>
  );
}
