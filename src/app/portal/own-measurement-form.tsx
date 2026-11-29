"use client";

import { useFormAction } from "@/hooks/use-form-action";
import { useEffect, useRef } from "react";
import { toast } from "sonner";
import { addOwnMeasurement } from "@/app/actions/portal";
import { Button } from "@/components/ui/button";
import { Field, Input } from "@/components/ui/form";
import { Alert } from "@/components/ui/misc";
import { todayIso } from "@/lib/utils";

export function OwnMeasurementForm() {
  const [state, action, pending] = useFormAction(addOwnMeasurement);
  const ref = useRef<HTMLFormElement>(null);
  const e = state.fieldErrors ?? {};
  useEffect(() => {
    if (state.ok && state.message) {
      toast.success(state.message);
      ref.current?.reset();
    }
  }, [state]);
  return (
    <form ref={ref} onSubmit={action} className="grid gap-4 sm:grid-cols-4 sm:items-end" noValidate>
      {state.message && !state.ok && <Alert tone="danger" className="sm:col-span-4">{state.message}</Alert>}
      <Field label="Fecha" htmlFor="p_date" error={e.measured_at}>
        <Input id="p_date" name="measured_at" type="date" defaultValue={todayIso()} max={todayIso()} />
      </Field>
      <Field label="Peso (kg)" htmlFor="p_weight" error={e.weight_kg}>
        <Input id="p_weight" name="weight_kg" inputMode="decimal" />
      </Field>
      <Field label="Cintura (cm)" htmlFor="p_waist" error={e.waist_cm}>
        <Input id="p_waist" name="waist_cm" inputMode="decimal" />
      </Field>
      <Button type="submit" disabled={pending}>
        {pending ? "Guardando…" : "Registrar"}
      </Button>
    </form>
  );
}
