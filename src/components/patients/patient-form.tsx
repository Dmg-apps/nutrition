"use client";

import { FOLLOW_UP_OPTIONS } from "@/lib/diet/plan";
import { useFormAction } from "@/hooks/use-form-action";
import Link from "next/link";
import { useMemo, useState } from "react";
import { Button } from "@/components/ui/button";
import { CheckboxPill, Field, FormSection, Input, Select, Textarea } from "@/components/ui/form";
import { Alert } from "@/components/ui/misc";
import { Switch } from "@/components/ui/switch";
import { ageInYears } from "@/lib/nutrition/anthropometry";
import { eatingHours, windowEndFromFasting } from "@/lib/nutrition/schedule";
import { clinicalVisibility } from "@/lib/patients/clinical-visibility";
import {
  ACTIVITY_OPTIONS,
  ALLERGEN_OPTIONS,
  DIET_OPTIONS,
  FASTING_PRESETS,
  GOAL_OPTIONS,
  INTOLERANCE_OPTIONS,
  SLEEP_LABEL,
  STRESS_LABEL,
} from "@/lib/patients/constants";
import type { FemaleHealth, MaleHealth } from "@/lib/patients/schema";
import type { Database } from "@/lib/supabase/database.types";
import type { ActionState } from "@/lib/validation";

type PatientRow = Database["public"]["Tables"]["patients"]["Row"];

export interface PatientFormProps {
  action: (prev: ActionState, formData: FormData) => Promise<ActionState>;
  patient?: PatientRow;
  cancelHref: string;
  submitLabel: string;
}

const hhmm = (t: string | null | undefined) => (t ? t.slice(0, 5) : "");

export function PatientForm({ action, patient, cancelHref, submitLabel }: PatientFormProps) {
  const [state, formAction, pending] = useFormAction(action);
  const e = state.fieldErrors ?? {};
  const fh = (patient?.female_health ?? {}) as Partial<FemaleHealth>;
  const mh = (patient?.male_health ?? {}) as Partial<MaleHealth>;

  const [sex, setSex] = useState<"female" | "male" | "">(patient?.sex ?? "");
  const [birthDate, setBirthDate] = useState(patient?.birth_date ?? "");
  const [showAll, setShowAll] = useState(false);
  const [dietType, setDietType] = useState(patient?.diet_type ?? "omnivora");
  const [isAthlete, setIsAthlete] = useState(patient?.is_athlete ?? false);
  const [fasting, setFasting] = useState(patient?.fasting_enabled ?? false);
  const [fastingHours, setFastingHours] = useState<string>(String(patient?.fasting_hours ?? 16));
  const [windowStart, setWindowStart] = useState(hhmm(patient?.eating_window_start) || "12:00");
  const [windowEnd, setWindowEnd] = useState(hhmm(patient?.eating_window_end) || "20:00");
  const [pregnant, setPregnant] = useState(!!fh.pregnant);
  const [lactating, setLactating] = useState(!!fh.lactating);
  const [contraceptives, setContraceptives] = useState(!!fh.contraceptives);
  const [cardio, setCardio] = useState(!!mh.cardiovascular_history);

  const age = useMemo(() => {
    if (!/^\d{4}-\d{2}-\d{2}$/.test(birthDate)) return null;
    const a = ageInYears(birthDate);
    return a >= 0 && a < 130 ? a : null;
  }, [birthDate]);

  const vis = clinicalVisibility({ sex: sex || null, age, showAll });
  // Un bloque con datos ya guardados siempre se muestra.
  const showPregnancy = vis.female.pregnancyLactation || !!fh.pregnant || !!fh.lactating;
  const showMenopause = vis.female.menopause || !!fh.menopause_status || !!fh.hot_flashes;
  const showBone = vis.female.boneHealth || !!fh.bone_health;
  const showCycle = vis.female.menstrualCycle || !!fh.menstrual_cycle;
  const showProstate = vis.male.prostate || !!mh.prostate_status;

  const eatHours = useMemo(() => {
    try {
      return eatingHours(windowStart, windowEnd);
    } catch {
      return null;
    }
  }, [windowStart, windowEnd]);

  function applyFastingPreset(hours: number) {
    setFastingHours(String(hours));
    try {
      setWindowEnd(windowEndFromFasting(windowStart, hours));
    } catch {
      /* hora de inicio inválida: el usuario la corregirá */
    }
  }

  return (
    <form onSubmit={formAction} className="grid" noValidate>
      {state.message && !state.ok && <Alert tone="danger">{state.message}</Alert>}

      <FormSection title="Datos generales">
        <div className="grid gap-4 sm:grid-cols-2">
          <Field label="Nombre *" htmlFor="first_name" error={e.first_name}>
            <Input id="first_name" name="first_name" defaultValue={patient?.first_name} required aria-invalid={!!e.first_name} />
          </Field>
          <Field label="Apellidos *" htmlFor="last_name" error={e.last_name}>
            <Input id="last_name" name="last_name" defaultValue={patient?.last_name} required aria-invalid={!!e.last_name} />
          </Field>
          <Field label="Fecha de nacimiento *" htmlFor="birth_date" error={e.birth_date} hint={age != null ? `Edad: ${age} años` : undefined}>
            <Input
              id="birth_date"
              name="birth_date"
              type="date"
              value={birthDate}
              onChange={(ev) => setBirthDate(ev.target.value)}
              max={new Date().toISOString().slice(0, 10)}
              required
              aria-invalid={!!e.birth_date}
            />
          </Field>
          <Field label="Sexo biológico *" htmlFor="sex" error={e.sex}>
            <Select id="sex" name="sex" value={sex} onChange={(ev) => setSex(ev.target.value as "female" | "male")} required aria-invalid={!!e.sex}>
              <option value="" disabled>
                Selecciona…
              </option>
              <option value="female">Mujer</option>
              <option value="male">Hombre</option>
            </Select>
          </Field>
          <Field label="Correo electrónico" htmlFor="email" error={e.email} hint="Necesario para invitarle al portal.">
            <Input id="email" name="email" type="email" defaultValue={patient?.email ?? ""} aria-invalid={!!e.email} />
          </Field>
          <Field label="Teléfono" htmlFor="phone" error={e.phone}>
            <Input id="phone" name="phone" type="tel" defaultValue={patient?.phone ?? ""} />
          </Field>
          <Field label="Ocupación" htmlFor="occupation" error={e.occupation}>
            <Input id="occupation" name="occupation" defaultValue={patient?.occupation ?? ""} />
          </Field>
          <Field label="Revisiones" htmlFor="follow_up_frequency" hint="Cada cuánto le ves. Propone la duración de sus planes.">
            <Select id="follow_up_frequency" name="follow_up_frequency" defaultValue={patient?.follow_up_frequency ?? ""}>
              <option value="">Sin definir</option>
              {FOLLOW_UP_OPTIONS.map((o) => (
                <option key={o.value} value={o.value}>
                  {o.label}
                </option>
              ))}
            </Select>
          </Field>
          <Field label="Nivel de actividad física *" htmlFor="activity_level" error={e.activity_level}>
            <Select id="activity_level" name="activity_level" defaultValue={patient?.activity_level ?? "sedentary"}>
              {ACTIVITY_OPTIONS.map((o) => (
                <option key={o.value} value={o.value}>
                  {o.label} — {o.hint}
                </option>
              ))}
            </Select>
          </Field>
        </div>
        <div className="flex items-center gap-3">
          <Switch id="is_athlete_switch" checked={isAthlete} onCheckedChange={setIsAthlete} />
          <label htmlFor="is_athlete_switch" className="text-[13px] text-ink-soft">
            Practica deporte de forma regular / deportista
          </label>
          {isAthlete && <input type="hidden" name="is_athlete" value="on" />}
        </div>
        {isAthlete && (
          <div className="grid gap-4 sm:grid-cols-2">
            <Field label="Deporte" htmlFor="sport" error={e.sport}>
              <Input id="sport" name="sport" defaultValue={patient?.sport ?? ""} placeholder="p. ej. running, crossfit" />
            </Field>
            <Field label="Horas de entrenamiento por semana *" htmlFor="training_hours_per_week" error={e.training_hours_per_week}>
              <Input
                id="training_hours_per_week"
                name="training_hours_per_week"
                inputMode="decimal"
                defaultValue={patient?.training_hours_per_week ?? ""}
                aria-invalid={!!e.training_hours_per_week}
              />
            </Field>
          </div>
        )}
      </FormSection>

      <FormSection title="Salud y hábitos">
        <div className="grid gap-4 sm:grid-cols-2">
          <Field label="Medicación actual" htmlFor="medication" error={e.medication}>
            <Textarea id="medication" name="medication" defaultValue={patient?.medication ?? ""} />
          </Field>
          <Field label="Antecedentes personales" htmlFor="medical_history" error={e.medical_history}>
            <Textarea id="medical_history" name="medical_history" defaultValue={patient?.medical_history ?? ""} />
          </Field>
          <Field label="Antecedentes familiares" htmlFor="family_history" error={e.family_history}>
            <Textarea id="family_history" name="family_history" defaultValue={patient?.family_history ?? ""} />
          </Field>
          <div className="grid gap-4">
            <Field label="Calidad del sueño" htmlFor="sleep_quality" error={e.sleep_quality}>
              <Select id="sleep_quality" name="sleep_quality" defaultValue={patient?.sleep_quality ?? ""}>
                <option value="">Sin valorar</option>
                {[1, 2, 3, 4, 5].map((n) => (
                  <option key={n} value={n}>
                    {n} · {SLEEP_LABEL[n]}
                  </option>
                ))}
              </Select>
            </Field>
            <Field label="Nivel de estrés" htmlFor="stress_level" error={e.stress_level}>
              <Select id="stress_level" name="stress_level" defaultValue={patient?.stress_level ?? ""}>
                <option value="">Sin valorar</option>
                {[1, 2, 3, 4, 5].map((n) => (
                  <option key={n} value={n}>
                    {n} · {STRESS_LABEL[n]}
                  </option>
                ))}
              </Select>
            </Field>
            <Field label="Hidratación (litros/día)" htmlFor="hydration_liters" error={e.hydration_liters}>
              <Input id="hydration_liters" name="hydration_liters" inputMode="decimal" defaultValue={patient?.hydration_liters ?? ""} />
            </Field>
          </div>
        </div>
      </FormSection>

      <FormSection title="Alimentación" description="Preferencias, alergias, intolerancias y aversiones.">
        <div className="grid gap-4 sm:grid-cols-2">
          <Field label="Tipo de alimentación *" htmlFor="diet_type" error={e.diet_type}>
            <Select id="diet_type" name="diet_type" value={dietType} onChange={(ev) => setDietType(ev.target.value)}>
              {DIET_OPTIONS.map((o) => (
                <option key={o.value} value={o.value}>
                  {o.label}
                </option>
              ))}
            </Select>
          </Field>
          {dietType === "otra" && (
            <Field label="Describe la modalidad *" htmlFor="diet_type_other" error={e.diet_type_other}>
              <Input id="diet_type_other" name="diet_type_other" defaultValue={patient?.diet_type_other ?? ""} aria-invalid={!!e.diet_type_other} />
            </Field>
          )}
        </div>
        <div>
          <p className="mb-2 text-xs font-medium text-ink-soft">Alergias (14 alérgenos UE)</p>
          <div className="flex flex-wrap gap-2">
            {ALLERGEN_OPTIONS.map((o) => (
              <CheckboxPill key={o.value} name="allergies" value={o.value} label={o.label} defaultChecked={patient?.allergies.includes(o.value)} />
            ))}
          </div>
        </div>
        <div>
          <p className="mb-2 text-xs font-medium text-ink-soft">Intolerancias</p>
          <div className="flex flex-wrap gap-2">
            {INTOLERANCE_OPTIONS.map((o) => (
              <CheckboxPill key={o.value} name="intolerances" value={o.value} label={o.label} defaultChecked={patient?.intolerances.includes(o.value)} />
            ))}
          </div>
        </div>
        <div className="grid gap-4 sm:grid-cols-2">
          <Field label="Otras alergias o intolerancias" htmlFor="allergies_other" error={e.allergies_other}>
            <Textarea id="allergies_other" name="allergies_other" defaultValue={patient?.allergies_other ?? ""} className="min-h-20" />
          </Field>
          <Field
            label="Aversiones alimentarias"
            htmlFor="aversions"
            error={e.aversions}
            hint="Separa los alimentos con comas. Incluye motivos personales, religiosos o culturales."
          >
            <Textarea id="aversions" name="aversions" defaultValue={patient?.aversions.join(", ") ?? ""} className="min-h-20" />
          </Field>
          <Field label="Motivo / notas sobre aversiones" htmlFor="aversions_notes" error={e.aversions_notes}>
            <Input id="aversions_notes" name="aversions_notes" defaultValue={patient?.aversions_notes ?? ""} />
          </Field>
        </div>
      </FormSection>

      <FormSection title="Ayuno intermitente">
        <div className="flex items-center gap-3">
          <Switch id="fasting_switch" checked={fasting} onCheckedChange={setFasting} />
          <label htmlFor="fasting_switch" className="text-[13px] text-ink-soft">
            Realiza ayuno intermitente
          </label>
          {fasting && <input type="hidden" name="fasting_enabled" value="on" />}
        </div>
        {fasting && (
          <div className="grid gap-4 rounded-lg border border-sand-200 bg-sand-50 p-4">
            <div>
              <p className="mb-2 text-xs font-medium text-ink-soft">Horas de ayuno</p>
              <div className="flex flex-wrap gap-2">
                {FASTING_PRESETS.map((h) => (
                  <button
                    key={h}
                    type="button"
                    onClick={() => applyFastingPreset(h)}
                    aria-pressed={Number(fastingHours) === h}
                    className="tabular inline-flex h-7 items-center rounded-md border border-sand-200 bg-white px-2.5 text-xs text-ink-soft hover:border-sand-300 aria-pressed:border-sage-600 aria-pressed:bg-sage-50 aria-pressed:text-sage-800"
                  >
                    {h}:{24 - h}
                  </button>
                ))}
              </div>
            </div>
            <div className="grid gap-4 sm:grid-cols-4">
              <Field label="Horas de ayuno *" htmlFor="fasting_hours" error={e.fasting_hours} hint="Personalizable (8-23)">
                <Input
                  id="fasting_hours"
                  name="fasting_hours"
                  inputMode="numeric"
                  value={fastingHours}
                  onChange={(ev) => setFastingHours(ev.target.value)}
                  aria-invalid={!!e.fasting_hours}
                />
              </Field>
              <Field label="Inicio ventana *" htmlFor="eating_window_start" error={e.eating_window_start}>
                <Input
                  id="eating_window_start"
                  name="eating_window_start"
                  type="time"
                  value={windowStart}
                  onChange={(ev) => setWindowStart(ev.target.value)}
                />
              </Field>
              <Field label="Fin ventana *" htmlFor="eating_window_end" error={e.eating_window_end}>
                <Input id="eating_window_end" name="eating_window_end" type="time" value={windowEnd} onChange={(ev) => setWindowEnd(ev.target.value)} />
              </Field>
              <Field label="Comidas en la ventana *" htmlFor="fasting_meals" error={e.fasting_meals}>
                <Select id="fasting_meals" name="fasting_meals" defaultValue={patient?.fasting_meals ?? 3}>
                  {[1, 2, 3, 4, 5, 6].map((n) => (
                    <option key={n} value={n}>
                      {n}
                    </option>
                  ))}
                </Select>
              </Field>
            </div>
            {eatHours != null && (
              <p className="text-xs text-ink-soft" aria-live="polite">
                Ventana de alimentación: <strong>{eatHours} h</strong>
                {Number(fastingHours) > 0 && Math.abs(eatHours + Number(fastingHours) - 24) > 0.01 && (
                  <span className="ml-2 text-warning-700">· no cuadra con {fastingHours} h de ayuno</span>
                )}
              </p>
            )}
          </div>
        )}
      </FormSection>

      {sex && (
        <FormSection
          title={sex === "female" ? "Salud de la mujer" : "Salud del hombre"}
          description="Los campos se adaptan a la edad. Puedes mostrarlos todos si es clínicamente relevante."
        >
          <div className="flex items-center gap-3">
            <Switch id="show_all" checked={showAll} onCheckedChange={setShowAll} />
            <label htmlFor="show_all" className="text-[13px] text-ink-soft">
              Mostrar todos los campos
            </label>
          </div>

          {sex === "female" && (
            <div className="grid gap-4 sm:grid-cols-2">
              {showCycle && (
                <>
                  <Field label="Regularidad del ciclo menstrual" htmlFor="fh.menstrual_cycle">
                    <Select id="fh.menstrual_cycle" name="fh.menstrual_cycle" defaultValue={fh.menstrual_cycle ?? ""}>
                      <option value="">Sin valorar</option>
                      <option value="regular">Regular</option>
                      <option value="irregular">Irregular</option>
                      <option value="ausente">Ausente</option>
                    </Select>
                  </Field>
                  <Field label="Síntomas premenstruales" htmlFor="fh.pms_symptoms">
                    <Input id="fh.pms_symptoms" name="fh.pms_symptoms" defaultValue={fh.pms_symptoms ?? ""} />
                  </Field>
                  <div className="flex flex-col gap-2">
                    <ToggleRow id="fh_contraceptives" label="Usa anticonceptivos" checked={contraceptives} onChange={setContraceptives} name="fh.contraceptives" />
                    {contraceptives && (
                      <Input name="fh.contraceptive_type" aria-label="Tipo de anticonceptivo" placeholder="Tipo" defaultValue={fh.contraceptive_type ?? ""} />
                    )}
                  </div>
                  <div className="flex flex-wrap gap-2 self-center">
                    <CheckboxPill name="fh.pcos" value="on" label="SOP" defaultChecked={!!fh.pcos} />
                    <CheckboxPill name="fh.endometriosis" value="on" label="Endometriosis" defaultChecked={!!fh.endometriosis} />
                  </div>
                </>
              )}
              {showPregnancy && (
                <>
                  <div className="flex flex-col gap-2">
                    <ToggleRow id="fh_pregnant" label="Embarazo" checked={pregnant} onChange={setPregnant} name="fh.pregnant" />
                    {pregnant && (
                      <Field label="Semana de gestación *" htmlFor="fh.pregnancy_week" error={e["female_health.pregnancy_week"]}>
                        <Input id="fh.pregnancy_week" name="fh.pregnancy_week" inputMode="numeric" defaultValue={fh.pregnancy_week ?? ""} />
                      </Field>
                    )}
                  </div>
                  <div className="flex flex-col gap-2">
                    <ToggleRow id="fh_lactating" label="Lactancia" checked={lactating} onChange={setLactating} name="fh.lactating" />
                    {lactating && (
                      <Field label="Meses desde el parto" htmlFor="fh.lactation_months" error={e["female_health.lactation_months"]}>
                        <Input id="fh.lactation_months" name="fh.lactation_months" inputMode="numeric" defaultValue={fh.lactation_months ?? ""} />
                      </Field>
                    )}
                  </div>
                </>
              )}
              {showMenopause && (
                <>
                  <Field label="Etapa hormonal" htmlFor="fh.menopause_status">
                    <Select id="fh.menopause_status" name="fh.menopause_status" defaultValue={fh.menopause_status ?? ""}>
                      <option value="">Sin valorar</option>
                      <option value="no">Premenopausia</option>
                      <option value="perimenopausia">Perimenopausia</option>
                      <option value="menopausia">Menopausia</option>
                    </Select>
                  </Field>
                  <div className="self-end">
                    <CheckboxPill name="fh.hot_flashes" value="on" label="Bochornos" defaultChecked={!!fh.hot_flashes} />
                  </div>
                </>
              )}
              {showBone && (
                <Field label="Salud ósea" htmlFor="fh.bone_health">
                  <Select id="fh.bone_health" name="fh.bone_health" defaultValue={fh.bone_health ?? ""}>
                    <option value="">Sin valorar</option>
                    <option value="sin_riesgo">Sin riesgo conocido</option>
                    <option value="riesgo">Riesgo de osteopenia/osteoporosis</option>
                    <option value="osteopenia">Osteopenia diagnosticada</option>
                    <option value="osteoporosis">Osteoporosis diagnosticada</option>
                  </Select>
                </Field>
              )}
            </div>
          )}

          {sex === "male" && (
            <div className="grid gap-4 sm:grid-cols-2">
              {showProstate && (
                <>
                  <Field label="Salud prostática" htmlFor="mh.prostate_status">
                    <Select id="mh.prostate_status" name="mh.prostate_status" defaultValue={mh.prostate_status ?? ""}>
                      <option value="">Sin valorar</option>
                      <option value="sin_alteraciones">Sin alteraciones conocidas</option>
                      <option value="hbp">Hiperplasia benigna</option>
                      <option value="en_seguimiento">En seguimiento urológico</option>
                      <option value="otro">Otro</option>
                    </Select>
                  </Field>
                  <Field label="Notas prostáticas" htmlFor="mh.prostate_notes">
                    <Input id="mh.prostate_notes" name="mh.prostate_notes" defaultValue={mh.prostate_notes ?? ""} />
                  </Field>
                </>
              )}
              {vis.male.energyLibido && (
                <>
                  <Field label="Nivel de energía (1-5)" htmlFor="mh.energy_level" error={e["male_health.energy_level"]}>
                    <Select id="mh.energy_level" name="mh.energy_level" defaultValue={mh.energy_level ?? ""}>
                      <option value="">Sin valorar</option>
                      {[1, 2, 3, 4, 5].map((n) => (
                        <option key={n} value={n}>
                          {n}
                        </option>
                      ))}
                    </Select>
                  </Field>
                  <Field label="Libido (1-5)" htmlFor="mh.libido_level" error={e["male_health.libido_level"]}>
                    <Select id="mh.libido_level" name="mh.libido_level" defaultValue={mh.libido_level ?? ""}>
                      <option value="">Sin valorar</option>
                      {[1, 2, 3, 4, 5].map((n) => (
                        <option key={n} value={n}>
                          {n}
                        </option>
                      ))}
                    </Select>
                  </Field>
                </>
              )}
              <div className="flex flex-col gap-2">
                <ToggleRow id="mh_cardio" label="Antecedentes cardiovasculares" checked={cardio} onChange={setCardio} name="mh.cardiovascular_history" />
                {cardio && (
                  <Input name="mh.cardiovascular_notes" aria-label="Detalle cardiovascular" placeholder="Detalle" defaultValue={mh.cardiovascular_notes ?? ""} />
                )}
              </div>
              <Field label="Distribución de grasa visceral" htmlFor="mh.visceral_fat">
                <Select id="mh.visceral_fat" name="mh.visceral_fat" defaultValue={mh.visceral_fat ?? ""}>
                  <option value="">Sin valorar</option>
                  <option value="baja">Baja</option>
                  <option value="moderada">Moderada</option>
                  <option value="elevada">Elevada</option>
                </Select>
              </Field>
            </div>
          )}

          <Field label="Otros datos clínicos relevantes" htmlFor="other_clinical" hint="Cualquier información adicional, independientemente del sexo o la edad.">
            <Textarea id="other_clinical" name="other_clinical" defaultValue={patient?.other_clinical ?? ""} />
          </Field>
        </FormSection>
      )}

      <FormSection title="Objetivos nutricionales" description="Puedes seleccionar varios.">
        <div className="flex flex-wrap gap-2">
          {GOAL_OPTIONS.map((o) => (
            <CheckboxPill key={o.value} name="goals" value={o.value} label={o.label} defaultChecked={patient?.goals.includes(o.value)} />
          ))}
        </div>
        <Field label="Comentarios sobre los objetivos" htmlFor="goals_notes" error={e.goals_notes}>
          <Textarea id="goals_notes" name="goals_notes" defaultValue={patient?.goals_notes ?? ""} />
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

function ToggleRow({
  id,
  label,
  checked,
  onChange,
  name,
}: {
  id: string;
  label: string;
  checked: boolean;
  onChange: (v: boolean) => void;
  name: string;
}) {
  return (
    <div className="flex items-center gap-3">
      <Switch id={id} checked={checked} onCheckedChange={onChange} />
      <label htmlFor={id} className="text-[13px] text-ink-soft">
        {label}
      </label>
      {checked && <input type="hidden" name={name} value="on" />}
    </div>
  );
}
