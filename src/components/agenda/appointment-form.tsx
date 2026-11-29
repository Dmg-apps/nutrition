"use client";

import Link from "next/link";
import { useState } from "react";
import { Button } from "@/components/ui/button";
import { Field, Input, Select, Textarea } from "@/components/ui/form";
import { Alert } from "@/components/ui/misc";
import { useFormAction } from "@/hooks/use-form-action";
import { DURATION_PRESETS, KIND_OPTIONS, MODE_OPTIONS, STATUS_OPTIONS } from "@/lib/agenda/constants";
import type { ActionState } from "@/lib/validation";

export interface AppointmentFormValues {
  patient_id: string;
  date: string;
  time: string;
  duration_min: number;
  kind: string;
  mode: string;
  status: string;
  location: string | null;
  notes: string | null;
}

export function AppointmentForm({
  action,
  patients,
  initial,
  cancelHref,
  submitLabel,
}: {
  action: (prev: ActionState, fd: FormData) => Promise<ActionState>;
  patients: Array<{ id: string; name: string }>;
  initial: AppointmentFormValues;
  cancelHref: string;
  submitLabel: string;
}) {
  const [state, onSubmit, pending] = useFormAction(action);
  const e = state.fieldErrors ?? {};
  const [duration, setDuration] = useState(String(initial.duration_min));
  const [mode, setMode] = useState(initial.mode);

  return (
    <form onSubmit={onSubmit} className="grid max-w-2xl gap-4" noValidate>
      {state.message && !state.ok && <Alert tone="danger">{state.message}</Alert>}
      <Field label="Paciente *" htmlFor="a_patient" error={e.patient_id}>
        <Select id="a_patient" name="patient_id" defaultValue={initial.patient_id} aria-invalid={!!e.patient_id}>
          <option value="" disabled>
            Selecciona un paciente…
          </option>
          {patients.map((p) => (
            <option key={p.id} value={p.id}>
              {p.name}
            </option>
          ))}
        </Select>
      </Field>
      <div className="grid gap-4 sm:grid-cols-3">
        <Field label="Fecha *" htmlFor="a_date" error={e.date}>
          <Input id="a_date" name="date" type="date" defaultValue={initial.date} aria-invalid={!!e.date} />
        </Field>
        <Field label="Hora *" htmlFor="a_time" error={e.time}>
          <Input id="a_time" name="time" type="time" step={300} defaultValue={initial.time} aria-invalid={!!e.time} />
        </Field>
        <Field label="Duración (min) *" htmlFor="a_duration" error={e.duration_min}>
          <Input id="a_duration" name="duration_min" inputMode="numeric" value={duration} onChange={(ev) => setDuration(ev.target.value)} />
        </Field>
      </div>
      <div className="-mt-2 flex gap-1">
        {DURATION_PRESETS.map((d) => (
          <button
            key={d}
            type="button"
            onClick={() => setDuration(String(d))}
            aria-pressed={duration === String(d)}
            className="tabular h-6 rounded border border-sand-200 px-2 text-[11px] text-ink-muted hover:border-sand-300 aria-pressed:border-sage-600 aria-pressed:bg-sage-50 aria-pressed:text-sage-800"
          >
            {d} min
          </button>
        ))}
      </div>
      <div className="grid gap-4 sm:grid-cols-3">
        <Field label="Tipo" htmlFor="a_kind" error={e.kind}>
          <Select id="a_kind" name="kind" defaultValue={initial.kind}>
            {KIND_OPTIONS.map((o) => (
              <option key={o.value} value={o.value}>
                {o.label}
              </option>
            ))}
          </Select>
        </Field>
        <Field label="Modalidad" htmlFor="a_mode" error={e.mode}>
          <Select id="a_mode" name="mode" value={mode} onChange={(ev) => setMode(ev.target.value)}>
            {MODE_OPTIONS.map((o) => (
              <option key={o.value} value={o.value}>
                {o.label}
              </option>
            ))}
          </Select>
        </Field>
        <Field label="Estado" htmlFor="a_status" error={e.status}>
          <Select id="a_status" name="status" defaultValue={initial.status}>
            {STATUS_OPTIONS.map((o) => (
              <option key={o.value} value={o.value}>
                {o.label}
              </option>
            ))}
          </Select>
        </Field>
      </div>
      <Field
        label={mode === "online" ? "Enlace de la videollamada" : mode === "telefono" ? "Teléfono de contacto" : "Lugar"}
        htmlFor="a_location"
        error={e.location}
        hint={mode === "online" ? "Si Google Calendar está conectado, el enlace de Meet se genera automáticamente; déjalo vacío." : "Se incluye en el recordatorio al paciente."}
      >
        <Input id="a_location" name="location" defaultValue={initial.location ?? ""} />
      </Field>
      <Field label="Notas internas" htmlFor="a_notes" error={e.notes} hint="Solo visibles para ti.">
        <Textarea id="a_notes" name="notes" defaultValue={initial.notes ?? ""} className="min-h-20" />
      </Field>
      <div className="flex justify-end gap-2 border-t border-sand-200 pt-4">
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
