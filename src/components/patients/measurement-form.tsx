"use client";

import { useFormAction } from "@/hooks/use-form-action";
import { useEffect, useRef } from "react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Field, Input, Textarea } from "@/components/ui/form";
import { Alert } from "@/components/ui/misc";
import { todayIso } from "@/lib/utils";
import type { ActionState } from "@/lib/validation";

export function MeasurementForm({
  action,
  lastHeight,
}: {
  action: (prev: ActionState, fd: FormData) => Promise<ActionState>;
  lastHeight?: number | null;
}) {
  const [state, formAction, pending] = useFormAction(action);
  const formRef = useRef<HTMLFormElement>(null);
  const e = state.fieldErrors ?? {};

  useEffect(() => {
    if (state.ok && state.message) {
      toast.success(state.message);
      formRef.current?.reset();
    }
  }, [state]);

  const num = (name: string, label: string, hint?: string, defaultValue?: string | number | null) => (
    <Field label={label} htmlFor={`m_${name}`} error={e[name]} hint={hint}>
      <Input id={`m_${name}`} name={name} inputMode="decimal" defaultValue={defaultValue ?? ""} aria-invalid={!!e[name]} />
    </Field>
  );

  return (
    <form ref={formRef} onSubmit={formAction} className="grid gap-4" noValidate>
      {state.message && !state.ok && <Alert tone="danger">{state.message}</Alert>}
      <div className="grid gap-4 sm:grid-cols-3 lg:grid-cols-4">
        <Field label="Fecha *" htmlFor="m_measured_at" error={e.measured_at}>
          <Input id="m_measured_at" name="measured_at" type="date" defaultValue={todayIso()} max={todayIso()} />
        </Field>
        {num("weight_kg", "Peso (kg)")}
        {num("height_cm", "Altura (cm)", lastHeight ? "Precargada de la última medición" : undefined, lastHeight)}
        {num("body_fat_pct", "% grasa corporal")}
        {num("muscle_mass_kg", "Masa muscular (kg)")}
        {num("waist_cm", "Cintura (cm)")}
        {num("hip_cm", "Cadera (cm)")}
        {num("chest_cm", "Pecho (cm)")}
        {num("arm_cm", "Brazo (cm)")}
        {num("thigh_cm", "Muslo (cm)")}
        {num("calf_cm", "Gemelo (cm)")}
      </div>
      <Field label="Observaciones" htmlFor="m_notes" error={e.notes}>
        <Textarea id="m_notes" name="notes" className="min-h-16" />
      </Field>
      <div className="flex justify-end">
        <Button type="submit" disabled={pending}>
          {pending ? "Guardando…" : "Guardar medición"}
        </Button>
      </div>
    </form>
  );
}
