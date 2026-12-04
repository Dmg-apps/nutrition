"use client";

import { Sparkles } from "lucide-react";
import Link from "next/link";
import { useState } from "react";
import { generatePlan } from "@/app/actions/diets";
import { Button } from "@/components/ui/button";
import { Field, FormSection, Input, Select } from "@/components/ui/form";
import { Alert } from "@/components/ui/misc";
import { useFormAction } from "@/hooks/use-form-action";
import { GOAL_OPTIONS } from "@/lib/patients/constants";
import { FOLLOW_UP_OPTIONS, PLAN_DURATIONS } from "@/lib/diet/plan";
import { cn } from "@/lib/utils";

export interface PatientOption {
  id: string;
  name: string;
  firstGoal: string;
  hasMeasurement: boolean;
  fasting: string | null;
  followUp: string | null;
}

export function NewPlanForm({ patients, initialPatient, aiReady }: { patients: PatientOption[]; initialPatient: string; aiReady: boolean }) {
  const [state, onSubmit, pending] = useFormAction(generatePlan);
  const e = state.fieldErrors ?? {};
  const [patientId, setPatientId] = useState(initialPatient);
  const [mode, setMode] = useState<"ia" | "manual">(aiReady ? "ia" : "manual");
  const patient = patients.find((p) => p.id === patientId);
  const durationFor = (p?: PatientOption) => String(FOLLOW_UP_OPTIONS.find((f) => f.value === p?.followUp)?.planDays ?? 7);
  const [days, setDays] = useState(() => durationFor(patients.find((p) => p.id === initialPatient)));
  const followUp = FOLLOW_UP_OPTIONS.find((f) => f.value === patient?.followUp);

  return (
    <form onSubmit={onSubmit} className="grid" noValidate>
      {state.message && !state.ok && <Alert tone="danger" className="mb-6">{state.message}</Alert>}
      <input type="hidden" name="mode" value={mode} />

      <FormSection title="Paciente">
        <Field label="Paciente *" htmlFor="np_patient" error={e.patient_id}>
          <Select id="np_patient" name="patient_id" value={patientId} onChange={(ev) => {
              setPatientId(ev.target.value);
              setDays(durationFor(patients.find((p) => p.id === ev.target.value)));
            }}>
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
        {patient && !patient.hasMeasurement && (
          <Alert tone="warning">
            Este paciente no tiene peso y altura registrados. <Link href={`/pacientes/${patient.id}?tab=antropometria`} className="font-medium underline">Añade una medición</Link> para poder calcular sus requerimientos.
          </Alert>
        )}
        {patient?.fasting && <Alert tone="info">Ayuno intermitente activo: todas las comidas se programarán dentro de su ventana ({patient.fasting}).</Alert>}
      </FormSection>

      <FormSection title="Cómo crear el plan">
        <div className="grid gap-2 sm:grid-cols-2" role="radiogroup" aria-label="Modo">
          {(
            [
              ["ia", "Proponer con IA", "La IA elige platos de alimentos y recetas aptos; el motor ajusta cantidades. Siempre será un borrador."],
              ["manual", "Plantilla vacía", "Estructura de comidas con horarios y objetivos calóricos para completarla tú."],
            ] as const
          ).map(([value, title, desc]) => (
            <button
              key={value}
              type="button"
              role="radio"
              aria-checked={mode === value}
              disabled={value === "ia" && !aiReady}
              onClick={() => setMode(value)}
              className={cn(
                "rounded-lg border p-3 text-left transition-colors disabled:cursor-not-allowed disabled:opacity-50",
                mode === value ? "border-ink bg-sand-50" : "border-sand-200 hover:border-sand-300",
              )}
            >
              <p className="flex items-center gap-1.5 text-[13px] font-medium">
                {value === "ia" && <Sparkles className="size-3.5 text-sage-600" aria-hidden />} {title}
              </p>
              <p className="mt-1 text-xs leading-relaxed text-ink-muted">{desc}</p>
            </button>
          ))}
        </div>
        {!aiReady && <p className="text-xs text-ink-muted">La IA no está configurada en el servidor (falta GEMINI_API_KEY).</p>}
        {mode === "ia" && (
          <Alert tone="warning" title="Versión de pruebas">
            La IA gratuita de Google puede usar los datos enviados. Úsala solo con pacientes ficticios. Nunca se envían nombre ni datos de contacto.
          </Alert>
        )}
      </FormSection>

      <FormSection title="Estructura">
        <div className="grid gap-4 sm:grid-cols-3">
          <Field
            label="Duración"
            htmlFor="np_days"
            error={e.days}
            hint={followUp ? `Revisiones: ${followUp.label.toLowerCase()}.` : days === "15" || days === "30" ? "Con IA, los planes largos tardan algo más (se crean por semanas)." : undefined}
          >
            <Select id="np_days" name="days" value={days} onChange={(ev) => setDays(ev.target.value)}>
              {PLAN_DURATIONS.map((d) => (
                <option key={d.days} value={d.days}>
                  {d.label}
                </option>
              ))}
            </Select>
          </Field>
          <Field label="Comidas al día" htmlFor="np_meals" error={e.meals}>
            <Select id="np_meals" name="meals" defaultValue="5">
              {[2, 3, 4, 5, 6].map((d) => (
                <option key={d} value={d}>
                  {d}
                </option>
              ))}
            </Select>
          </Field>
          <Field label="Fecha de inicio" htmlFor="np_start" error={e.start_date}>
            <Input id="np_start" name="start_date" type="date" />
          </Field>
        </div>
        <Field label="Recetas" htmlFor="np_source" error={e.source}>
          <Select id="np_source" name="source" defaultValue="mixto">
            <option value="mixto">Combinar mi recetario con platos propuestos</option>
            <option value="recetario">Solo mi recetario</option>
            <option value="alimentos">Solo platos compuestos con alimentos</option>
          </Select>
        </Field>
      </FormSection>

      <FormSection title="Objetivo y energía" description="Vacío = cálculo automático con el motor de requerimientos.">
        <div className="grid gap-4 sm:grid-cols-2">
          <Field label="Objetivo" htmlFor="np_goal" error={e.goal}>
            <Select id="np_goal" name="goal" key={patientId} defaultValue={patient?.firstGoal ?? "mantenimiento"}>
              {GOAL_OPTIONS.map((g) => (
                <option key={g.value} value={g.value}>
                  {g.label}
                </option>
              ))}
            </Select>
          </Field>
          <Field label="Fórmula" htmlFor="np_formula">
            <Select id="np_formula" name="formula" defaultValue="mifflin_st_jeor">
              <option value="mifflin_st_jeor">Mifflin-St Jeor</option>
              <option value="harris_benedict">Harris-Benedict revisada</option>
              <option value="katch_mcardle">Katch-McArdle</option>
            </Select>
          </Field>
        </div>
        <div className="grid gap-4 sm:grid-cols-3">
          <Field label="Calorías objetivo" htmlFor="np_kcal" error={e.kcal} hint="Opcional">
            <Input id="np_kcal" name="kcal" inputMode="numeric" />
          </Field>
          <Field label="Proteína (g/kg)" htmlFor="np_prot" error={e.protein_g_kg} hint="Opcional">
            <Input id="np_prot" name="protein_g_kg" inputMode="decimal" />
          </Field>
          <Field label="Grasas (% kcal)" htmlFor="np_fat" error={e.fat_pct} hint="Opcional">
            <Input id="np_fat" name="fat_pct" inputMode="decimal" />
          </Field>
        </div>
      </FormSection>

      <FormSection title="Preferencias prácticas" description="Opcionales. Orientan a la IA.">
        <div className="grid gap-4 sm:grid-cols-2">
          <Field label="Presupuesto" htmlFor="np_budget">
            <Select id="np_budget" name="budget" defaultValue="">
              <option value="">Sin indicar</option>
              <option value="bajo">Ajustado</option>
              <option value="medio">Medio</option>
              <option value="alto">Holgado</option>
            </Select>
          </Field>
          <Field label="Tiempo para cocinar" htmlFor="np_time">
            <Select id="np_time" name="cooking_time" defaultValue="">
              <option value="">Sin indicar</option>
              <option value="15">Hasta 15 min por comida</option>
              <option value="30">Hasta 30 min</option>
              <option value="60">Hasta 1 hora</option>
            </Select>
          </Field>
        </div>
      </FormSection>

      <div className="sticky bottom-0 z-10 -mx-4 flex items-center justify-end gap-3 border-t border-sand-200 bg-white/95 px-4 py-3 backdrop-blur sm:-mx-6 sm:px-6 lg:-mx-8 lg:px-8">
        {pending && mode === "ia" && (
          <p className="text-xs text-ink-muted" aria-live="polite">
            Generando propuesta… puede tardar hasta un minuto.
          </p>
        )}
        <Button variant="outline" asChild>
          <Link href="/dietas">Cancelar</Link>
        </Button>
        <Button type="submit" disabled={pending || !patientId}>
          {pending ? (mode === "ia" ? "Generando…" : "Creando…") : mode === "ia" ? "Generar borrador" : "Crear plantilla"}
        </Button>
      </div>
    </form>
  );
}
