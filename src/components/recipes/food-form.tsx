"use client";

import { X } from "lucide-react";
import { Dialog } from "radix-ui";
import { useEffect, useRef } from "react";
import { toast } from "sonner";
import { createFood, type FoodHit } from "@/app/actions/recipes";
import { Button } from "@/components/ui/button";
import { CheckboxPill, Field, Input, Select } from "@/components/ui/form";
import { Alert } from "@/components/ui/misc";
import { useFormAction } from "@/hooks/use-form-action";
import { ALLERGEN_OPTIONS } from "@/lib/patients/constants";
import { FOOD_CATEGORY_OPTIONS, FOOD_ORIGIN_OPTIONS } from "@/lib/recipes/constants";

export function FoodForm({
  defaultName = "",
  onCreated,
  onCancel,
  idPrefix = "f",
}: {
  defaultName?: string;
  /** Si se indica, el alimento creado se devuelve (p. ej. para añadirlo a la comida que se está editando). */
  onCreated?: (food: FoodHit) => void;
  onCancel?: () => void;
  idPrefix?: string;
}) {
  const [state, onSubmit, pending] = useFormAction(createFood);
  const ref = useRef<HTMLFormElement>(null);
  const e = state.fieldErrors ?? {};
  // El efecto depende solo del resultado: una función nueva en cada render no debe añadir el alimento dos veces.
  const onCreatedRef = useRef(onCreated);
  useEffect(() => {
    onCreatedRef.current = onCreated;
  });
  useEffect(() => {
    if (state.ok && state.message) {
      toast.success(state.message);
      ref.current?.reset();
      if (state.food) onCreatedRef.current?.(state.food);
    }
  }, [state]);
  const id = (n: string) => `${idPrefix}_${n}`;

  const num = (name: string, label: string, required = false) => (
    <Field label={`${label}${required ? " *" : ""}`} htmlFor={id(name)} error={e[name]}>
      <Input id={id(name)} name={name} inputMode="decimal" aria-invalid={!!e[name]} />
    </Field>
  );

  return (
    <form ref={ref} onSubmit={onSubmit} className="grid gap-4" noValidate>
      {state.message && !state.ok && <Alert tone="danger">{state.message}</Alert>}
      <div className="grid gap-4 sm:grid-cols-3">
        <Field label="Nombre *" htmlFor={id("name")} error={e.name} className="sm:col-span-3">
          <Input id={id("name")} name="name" defaultValue={defaultName} placeholder="p. ej. Pan de espelta de mi panadería" aria-invalid={!!e.name} />
        </Field>
        <Field label="Categoría *" htmlFor={id("category")} error={e.category}>
          <Select id={id("category")} name="category" defaultValue="otros">
            {FOOD_CATEGORY_OPTIONS.map((c) => (
              <option key={c.value} value={c.value}>
                {c.label}
              </option>
            ))}
          </Select>
        </Field>
        <Field label="Origen *" htmlFor={id("origin")} error={e.origin} hint="Para calcular si es vegano/vegetariano.">
          <Select id={id("origin")} name="origin" defaultValue="vegetal">
            {FOOD_ORIGIN_OPTIONS.map((c) => (
              <option key={c.value} value={c.value}>
                {c.label}
              </option>
            ))}
          </Select>
        </Field>
        <Field label="Se mide en" htmlFor={id("unit")} hint="Las bebidas y aceites se muestran en ml (1 ml ≈ 1 g).">
          <Select id={id("unit")} name="unit" defaultValue="g">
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
      <div className="flex justify-end gap-2">
        {onCancel && (
          <Button type="button" variant="outline" onClick={onCancel} disabled={pending}>
            Cancelar
          </Button>
        )}
        <Button type="submit" disabled={pending}>
          {pending ? "Guardando…" : onCreated ? "Crear y añadir" : "Añadir alimento"}
        </Button>
      </div>
    </form>
  );
}

/** El formulario de alimento en una ventana, sin salir de la página (ficha, plan, receta). */
export function NewFoodDialog({ open, name, onOpenChange, onCreated }: { open: boolean; name: string; onOpenChange: (v: boolean) => void; onCreated: (food: FoodHit) => void }) {
  return (
    <Dialog.Root open={open} onOpenChange={onOpenChange}>
      <Dialog.Portal>
        <Dialog.Overlay className="fixed inset-0 z-50 bg-ink/15" />
        <Dialog.Content
          // Los eventos de React atraviesan el portal: que el envío no llegue al formulario de la página.
          onSubmit={(ev) => ev.stopPropagation()}
          className="fixed left-1/2 top-1/2 z-50 max-h-[90vh] w-[calc(100%-1.5rem)] max-w-2xl -translate-x-1/2 -translate-y-1/2 overflow-y-auto rounded-xl border border-sand-200 bg-white p-5 shadow-[var(--shadow-pop)]"
        >
          <div className="mb-4 flex items-start justify-between gap-3">
            <div>
              <Dialog.Title className="text-[15px] font-semibold">Nuevo alimento</Dialog.Title>
              <Dialog.Description className="mt-0.5 text-xs text-ink-muted">
                Se guarda en tus alimentos y se añade aquí. Copia los valores de la etiqueta nutricional.
              </Dialog.Description>
            </div>
            <Dialog.Close className="rounded p-1 text-ink-faint hover:bg-sand-100 hover:text-ink" aria-label="Cerrar">
              <X className="size-4" />
            </Dialog.Close>
          </div>
          {open && (
            <FoodForm
              idPrefix="nf"
              defaultName={name}
              onCancel={() => onOpenChange(false)}
              onCreated={(f) => {
                onCreated(f);
                onOpenChange(false);
              }}
            />
          )}
        </Dialog.Content>
      </Dialog.Portal>
    </Dialog.Root>
  );
}
