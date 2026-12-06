import { NotebookPen, Ruler } from "lucide-react";
import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { addMeasurement, addNote, deleteMeasurement, deleteNote } from "@/app/actions/patients";
import { MetricChart, type MetricPoint } from "@/components/charts/metric-chart";
import { ConsentPanel, type ConsentRow } from "@/components/patients/consent-panel";
import { FlashToast } from "@/components/patients/flash-toast";
import { MeasurementForm } from "@/components/patients/measurement-form";
import { NoteForm } from "@/components/patients/note-form";
import { PatientActions } from "@/components/patients/patient-actions";
import { EvolutionPdfButton } from "@/components/pdf/pdf-download";
import { buildEvolutionData, getBranding } from "@/lib/pdf/data";
import { PortalSettings } from "@/components/patients/portal-settings";
import { PreferencesReview } from "@/components/patients/preferences-review";
import { FixedMealsEditor } from "@/components/patients/fixed-meals-editor";
import { FOLLOW_UP_OPTIONS } from "@/lib/diet/plan";
import { parseFixedMealRequests, parseFixedMeals } from "@/lib/diet/fixed-meals";
import { RequirementsCalculator, type CalculatorPatient } from "@/components/patients/requirements-calculator";
import { RowDelete } from "@/components/patients/row-delete";
import { Badge } from "@/components/ui/badge";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Alert, EmptyState, Property, PropertyList, Stat } from "@/components/ui/misc";
import { ageInYears, BMI_CATEGORY_LABEL, bmiCategory, waistHipRatio, waistRisk } from "@/lib/nutrition/anthropometry";
import { eatingHours } from "@/lib/nutrition/schedule";
import type { PregnancyStatus } from "@/lib/nutrition/types";
import {
  ACTIVITY_OPTIONS,
  ALLERGEN_OPTIONS,
  DIET_OPTIONS,
  GOAL_OPTIONS,
  INTOLERANCE_OPTIONS,
  labelOf,
  SEX_LABEL,
  SLEEP_LABEL,
  STRESS_LABEL,
} from "@/lib/patients/constants";
import type { FemaleHealth, MaleHealth } from "@/lib/patients/schema";
import { createClient } from "@/lib/supabase/server";
import { cn, formatDate, formatNumber, initials, isoDaysAgo } from "@/lib/utils";

export const metadata: Metadata = { title: "Ficha del paciente" };

const TABS = [
  { key: "resumen", label: "Resumen" },
  { key: "antropometria", label: "Antropometría" },
  { key: "requerimientos", label: "Requerimientos" },
  { key: "notas", label: "Notas" },
  { key: "privacidad", label: "Privacidad y acceso" },
] as const;
type TabKey = (typeof TABS)[number]["key"];

type Params = {
  params: Promise<{ id: string }>;
  searchParams: Promise<{ tab?: string; crear?: string; creado?: string; guardado?: string; periodo?: string; origen?: string }>;
};

export default async function PatientPage({ params, searchParams }: Params) {
  const { id } = await params;
  const sp = await searchParams;
  const tab: TabKey = (TABS.find((t) => t.key === sp.tab)?.key ?? "resumen") as TabKey;
  const supabase = await createClient();

  const { data: patient } = await supabase.from("patients").select("*").eq("id", id).maybeSingle();
  if (!patient) notFound();

  const { data: measurements = [] } = await supabase
    .from("measurements")
    .select("*")
    .eq("patient_id", id)
    .order("measured_at", { ascending: true })
    .order("created_at", { ascending: true });

  const { data: plans } = await supabase
    .from("diet_plans")
    .select("id, title, status, version, created_at")
    .eq("patient_id", id)
    .order("created_at", { ascending: false })
    .limit(3);
  const { data: labReports } = await supabase
    .from("lab_reports")
    .select("id, doc_type, status, report_date, created_at, lab_results(status)")
    .eq("patient_id", id)
    .order("created_at", { ascending: false })
    .limit(3);
  const { data: declaredPrefs } = await supabase.from("patient_preferences").select("*").eq("patient_id", id).maybeSingle();
  const { data: upcomingAppts } = await supabase
    .from("appointments")
    .select("id, starts_at, status, kind")
    .eq("patient_id", id)
    .neq("status", "cancelada")
    .gte("starts_at", new Date().toISOString())
    .order("starts_at")
    .limit(3);
  const fixedMeals = parseFixedMeals(patient.fixed_meals);
  const fixedFoodIds = [...new Set(fixedMeals.flatMap((m) => m.items.map((i) => i.food_id)))];
  const { data: fixedFoods } = fixedFoodIds.length ? await supabase.from("foods").select("id, kcal, unit, density_g_ml").in("id", fixedFoodIds) : { data: [] };
  const fixedFoodMeta = Object.fromEntries((fixedFoods ?? []).map((f) => [f.id, { kcal: Number(f.kcal), unit: f.unit, density_g_ml: Number(f.density_g_ml) }]));
  // Solicitudes del portal aún sin revisar que no coinciden ya con lo configurado en la ficha.
  const prefsPending = !!declaredPrefs && (!declaredPrefs.reviewed_at || declaredPrefs.reviewed_at < declaredPrefs.updated_at);
  const fixedRequests = prefsPending
    ? parseFixedMealRequests(declaredPrefs?.fixed_meals).filter(
        (r) => !fixedMeals.some((m) => m.slot === r.slot && m.title.trim().toLowerCase() === r.description.trim().toLowerCase()),
      )
    : [];
  const evolutionPdf = tab === "antropometria" ? await buildEvolutionData(supabase, id, await getBranding(supabase)) : null;
  const age = ageInYears(patient.birth_date);
  const fh = patient.female_health as Partial<FemaleHealth>;
  const mh = patient.male_health as Partial<MaleHealth>;
  const ms = measurements ?? [];
  const periodo = PERIODS.some((p) => p.key === sp.periodo) ? sp.periodo! : "todo";
  const origen = sp.origen === "consulta" || sp.origen === "paciente" ? sp.origen : "todas";
  const filteredMs = filterMeasurements(ms, periodo, origen);
  const latest = ms.at(-1);
  const latestWith = <K extends keyof (typeof ms)[number]>(k: K) => [...ms].reverse().find((m) => m[k] != null)?.[k] ?? null;
  const lastWeight = latestWith("weight_kg") as number | null;
  const lastHeight = latestWith("height_cm") as number | null;
  const lastFat = latestWith("body_fat_pct") as number | null;
  const lastWaist = latestWith("waist_cm") as number | null;
  const lastHip = latestWith("hip_cm") as number | null;
  const lastBmi = lastWeight && lastHeight ? Math.round((lastWeight / (lastHeight / 100) ** 2) * 10) / 10 : null;
  const fullName = `${patient.first_name} ${patient.last_name}`;

  const pregnancy: PregnancyStatus = fh.pregnant && fh.pregnancy_week
    ? { kind: "pregnant", week: fh.pregnancy_week }
    : fh.lactating
      ? { kind: "lactating", monthsPostpartum: fh.lactation_months ?? 0 }
      : { kind: "none" };

  return (
    <>
      {sp.creado && <FlashToast message="Paciente creado." />}
      {sp.guardado && <FlashToast message="Cambios guardados." />}

      <div className="mb-5 flex flex-col gap-4 lg:flex-row lg:items-start lg:justify-between">
        <div className="flex items-start gap-3.5">
          <span className="flex size-11 shrink-0 items-center justify-center rounded-full bg-sage-100 text-sm font-semibold text-sage-800">
            {initials(patient.first_name, patient.last_name)}
          </span>
          <div className="min-w-0">
            <h1 className="text-xl font-semibold tracking-[-0.015em]">{fullName}</h1>
            <p className="mt-0.5 text-[13px] text-ink-muted">
              {SEX_LABEL[patient.sex]} · {age} años · {labelOf(DIET_OPTIONS, patient.diet_type)}
              {patient.email && <span className="hidden sm:inline"> · {patient.email}</span>}
            </p>
            <div className="mt-2 flex flex-wrap gap-1">
              {patient.archived_at && <Badge tone="warning">Archivado</Badge>}
              {fh.pregnant && <Badge tone="info">Embarazo · semana {fh.pregnancy_week}</Badge>}
              {fh.lactating && <Badge tone="info">Lactancia</Badge>}
              {patient.fasting_enabled && <Badge tone="sage">Ayuno {patient.fasting_hours}:{24 - (patient.fasting_hours ?? 0)}</Badge>}
              {patient.is_athlete && <Badge tone="sage">Deportista</Badge>}
              {age < 18 && <Badge tone="warning">Menor de edad</Badge>}
              {patient.user_id && <Badge>Portal activo</Badge>}
            </div>
          </div>
        </div>
        <PatientActions
          patientId={patient.id}
          archived={!!patient.archived_at}
          hasPortal={!!patient.user_id}
          hasEmail={!!patient.email}
          fullName={fullName}
        />
      </div>

      {(patient.allergies.length > 0 || patient.intolerances.length > 0 || patient.allergies_other) && (
        <Alert tone="danger" className="mb-5" title="Alergias e intolerancias">
          {[
            ...patient.allergies.map((a) => labelOf(ALLERGEN_OPTIONS, a)),
            ...patient.intolerances.map((i) => `${labelOf(INTOLERANCE_OPTIONS, i)} (intolerancia)`),
            patient.allergies_other,
          ]
            .filter(Boolean)
            .join(" · ")}
        </Alert>
      )}

      {declaredPrefs && (
        <div className="mb-5">
          <PreferencesReview
            patientId={patient.id}
            prefs={{ ...declaredPrefs, fixed_meals: fixedRequests }}
            recorded={{ allergies: patient.allergies, intolerances: patient.intolerances, allergies_other: patient.allergies_other, aversions: patient.aversions }}
          />
        </div>
      )}

      <nav aria-label="Secciones de la ficha" className="-mx-4 mb-6 overflow-x-auto px-4 sm:mx-0 sm:px-0">
        <ul className="flex min-w-max gap-4 border-b border-sand-200">
          {TABS.map((t) => (
            <li key={t.key}>
              <Link
                href={`/pacientes/${id}?tab=${t.key}`}
                aria-current={tab === t.key ? "page" : undefined}
                className={cn(
                  "-mb-px inline-block border-b-2 py-2 text-[13px] font-medium transition-colors",
                  tab === t.key ? "border-ink text-ink" : "border-transparent text-ink-muted hover:text-ink",
                )}
              >
                {t.label}
              </Link>
            </li>
          ))}
        </ul>
      </nav>

      {tab === "resumen" && (
        <div className="grid gap-8 lg:grid-cols-[1fr_300px]">
          <div className="grid content-start gap-0 divide-y divide-sand-200">
            <Section title="Salud y hábitos">
              <PropertyList>
                <Property label="Medicación">{patient.medication}</Property>
                <Property label="Antecedentes">{patient.medical_history}</Property>
                <Property label="Familiares">{patient.family_history}</Property>
                <Property label="Sueño">{patient.sleep_quality ? SLEEP_LABEL[patient.sleep_quality] : null}</Property>
                <Property label="Estrés">{patient.stress_level ? STRESS_LABEL[patient.stress_level] : null}</Property>
                <Property label="Hidratación">{patient.hydration_liters != null ? formatNumber(patient.hydration_liters, "l/día") : null}</Property>
              </PropertyList>
            </Section>
            <Section title="Alimentación">
              <PropertyList>
                <Property label="Modalidad">
                  {labelOf(DIET_OPTIONS, patient.diet_type)}
                  {patient.diet_type_other && ` · ${patient.diet_type_other}`}
                </Property>
                <Property label="Aversiones">
                  {patient.aversions.length ? patient.aversions.join(", ") : null}
                  {patient.aversions_notes && <span className="text-ink-muted"> · {patient.aversions_notes}</span>}
                </Property>
                <Property label="Ayuno">
                  {patient.fasting_enabled && patient.eating_window_start && patient.eating_window_end
                    ? `${patient.fasting_hours} h · ventana ${patient.eating_window_start.slice(0, 5)}–${patient.eating_window_end.slice(0, 5)} (${eatingHours(patient.eating_window_start, patient.eating_window_end)} h) · ${patient.fasting_meals} comidas`
                    : null}
                </Property>
              </PropertyList>
            </Section>
            <Section title="Comidas fijas" id="comidas-fijas">
              <p className="mb-3 text-xs text-ink-muted">Lo que el paciente quiere comer siempre. El generador de dietas las pone todos los días en ese momento.</p>
              <FixedMealsEditor patientId={patient.id} initial={fixedMeals} foods={fixedFoodMeta} requests={fixedRequests} autoCreate={fixedRequests.find((r) => r.slot === sp.crear)?.slot} />
            </Section>
            <Section title={patient.sex === "female" ? "Salud de la mujer" : "Salud del hombre"}>
              <PropertyList>
                {patient.sex === "female" ? <FemaleSummary fh={fh} /> : <MaleSummary mh={mh} />}
                <Property label="Otros datos">{patient.other_clinical}</Property>
              </PropertyList>
            </Section>
            <Section title="Objetivos">
              {patient.goals.length ? (
                <div className="flex flex-wrap gap-1">
                  {patient.goals.map((g) => (
                    <Badge key={g} tone="sage">
                      {labelOf(GOAL_OPTIONS, g)}
                    </Badge>
                  ))}
                </div>
              ) : (
                <p className="text-[13px] text-ink-faint">Sin objetivos definidos.</p>
              )}
              {patient.goals_notes && <p className="mt-3 whitespace-pre-line text-[13px] leading-relaxed text-ink-soft">{patient.goals_notes}</p>}
            </Section>
          </div>

          <aside className="grid content-start gap-6 lg:border-l lg:border-sand-200 lg:pl-8">
            <div>
              <p className="mb-3 text-xs font-medium text-ink-muted">Propiedades</p>
              <PropertyList>
                <Property label="Nacimiento">{formatDate(patient.birth_date)}</Property>
                <Property label="Ocupación">{patient.occupation}</Property>
                <Property label="Actividad">{labelOf(ACTIVITY_OPTIONS, patient.activity_level)}</Property>
                <Property label="Revisiones">{FOLLOW_UP_OPTIONS.find((f) => f.value === patient.follow_up_frequency)?.label ?? null}</Property>
                {patient.is_athlete && (
                  <Property label="Deporte">
                    {patient.sport ?? "—"} · {formatNumber(patient.training_hours_per_week, "h/sem")}
                  </Property>
                )}
                <Property label="Correo">{patient.email}</Property>
                <Property label="Teléfono">{patient.phone}</Property>
                <Property label="Alta">{formatDate(patient.created_at)}</Property>
              </PropertyList>
            </div>
            <div className="border-t border-sand-200 pt-6">
              <div className="mb-3 flex items-baseline justify-between">
                <p className="text-xs font-medium text-ink-muted">Planes nutricionales</p>
                <Link href={`/dietas/nuevo?paciente=${patient.id}`} className="text-[11px] font-medium text-ink-muted hover:text-ink">
                  + Nuevo plan
                </Link>
              </div>
              {plans?.length ? (
                <ul className="grid gap-1.5 text-[13px]">
                  {plans.map((pl) => (
                    <li key={pl.id}>
                      <Link href={`/dietas/${pl.id}`} className="flex justify-between gap-2 hover:underline">
                        <span className="truncate">
                          {pl.title} <span className="text-ink-faint">v{pl.version}</span>
                        </span>
                        <span className="text-xs text-ink-muted">{pl.status === "aprobado" ? "Aprobado" : pl.status === "borrador" ? "Borrador" : "Archivado"}</span>
                      </Link>
                    </li>
                  ))}
                </ul>
              ) : (
                <p className="text-[13px] text-ink-faint">Sin planes todavía.</p>
              )}
            </div>
            <div className="border-t border-sand-200 pt-6">
              <div className="mb-3 flex items-baseline justify-between">
                <p className="text-xs font-medium text-ink-muted">Analíticas</p>
                <Link href={`/analiticas?paciente=${patient.id}`} className="text-[11px] font-medium text-ink-muted hover:text-ink">
                  + Subir
                </Link>
              </div>
              {labReports?.length ? (
                <ul className="grid gap-1.5 text-[13px]">
                  {labReports.map((r) => {
                    const out = r.lab_results.filter((x) => x.status === "alto" || x.status === "bajo").length;
                    return (
                      <li key={r.id}>
                        <Link href={`/analiticas/${r.id}`} className="flex justify-between gap-2 hover:underline">
                          <span>{formatDate(r.report_date ?? r.created_at)}</span>
                          <span className="text-xs text-ink-muted">
                            {r.status === "confirmado" ? `${out} fuera de rango` : r.status === "extraido" ? "Por confirmar" : r.status === "error" ? "Error" : "Subido"}
                          </span>
                        </Link>
                      </li>
                    );
                  })}
                </ul>
              ) : (
                <p className="text-[13px] text-ink-faint">Sin documentos.</p>
              )}
            </div>
            <div className="border-t border-sand-200 pt-6">
              <div className="mb-3 flex items-baseline justify-between">
                <p className="text-xs font-medium text-ink-muted">Próximas citas</p>
                <Link href={`/agenda/nueva?paciente=${patient.id}`} className="text-[11px] font-medium text-ink-muted hover:text-ink">
                  + Nueva cita
                </Link>
              </div>
              {upcomingAppts?.length ? (
                <ul className="grid gap-1.5 text-[13px]">
                  {upcomingAppts.map((a) => (
                    <li key={a.id}>
                      <Link href={`/agenda/${a.id}`} className="flex justify-between gap-2 hover:underline">
                        <span>{new Date(a.starts_at).toLocaleString("es-ES", { timeZone: "Europe/Madrid", weekday: "short", day: "numeric", month: "short", hour: "2-digit", minute: "2-digit" })}</span>
                        <span className="text-xs text-ink-muted">{a.status === "confirmada" ? "Confirmada" : "Pendiente"}</span>
                      </Link>
                    </li>
                  ))}
                </ul>
              ) : (
                <p className="text-[13px] text-ink-faint">Sin citas programadas.</p>
              )}
            </div>
            <div className="border-t border-sand-200 pt-6">
              <div className="mb-3 flex items-baseline justify-between">
                <p className="text-xs font-medium text-ink-muted">Última antropometría</p>
                <span className="text-[11px] text-ink-faint">{latest ? formatDate(latest.measured_at) : ""}</span>
              </div>
              {latest ? (
                <div className="grid grid-cols-2 gap-x-4 gap-y-4">
                  <Stat label="Peso" value={formatNumber(lastWeight, "kg")} />
                  <Stat
                    label="IMC"
                    value={formatNumber(lastBmi)}
                    hint={lastBmi && age >= 18 ? BMI_CATEGORY_LABEL[bmiCategory(lastBmi)] : undefined}
                  />
                  <Stat label="Grasa" value={lastFat != null ? `${formatNumber(lastFat)} %` : "—"} />
                  <Stat
                    label="Cintura"
                    value={formatNumber(lastWaist, "cm")}
                    hint={lastWaist ? `Riesgo ${waistRisk(patient.sex, lastWaist).replace("_", " ")}` : undefined}
                  />
                  {lastWaist && lastHip && <Stat label="Cintura/cadera" value={formatNumber(waistHipRatio(lastWaist, lastHip))} />}
                </div>
              ) : (
                <p className="text-[13px] text-ink-faint">Sin mediciones todavía.</p>
              )}
            </div>
          </aside>
        </div>
      )}

      {tab === "antropometria" && (
        <div className="grid gap-6">
          <Card>
            <CardHeader>
              <CardTitle>Nueva medición</CardTitle>
              <CardDescription>El IMC se calcula automáticamente.</CardDescription>
            </CardHeader>
            <CardContent>
              <MeasurementForm action={addMeasurement.bind(null, patient.id)} lastHeight={lastHeight} />
            </CardContent>
          </Card>
          {ms.length === 0 ? (
            <EmptyState icon={Ruler} title="Sin mediciones" description="Registra la primera medición para ver la evolución." />
          ) : (
            <>
              <div className="flex flex-wrap items-center justify-between gap-3">
                <HistoryFilters patientId={patient.id} periodo={periodo} origen={origen} count={filteredMs.length} total={ms.length} />
                {evolutionPdf && <EvolutionPdfButton data={evolutionPdf} />}
              </div>
              <div className="grid gap-4 md:grid-cols-2">
                <MetricChart title="Peso" unit="kg" data={series(filteredMs, "weight_kg")} />
                <MetricChart title="IMC" unit="" data={series(filteredMs, "bmi")} />
                <MetricChart title="Grasa corporal" unit="%" data={series(filteredMs, "body_fat_pct")} />
                <MetricChart title="Masa muscular" unit="kg" data={series(filteredMs, "muscle_mass_kg")} />
                <MetricChart title="Cintura" unit="cm" data={series(filteredMs, "waist_cm")} />
                <MetricChart title="Cadera" unit="cm" data={series(filteredMs, "hip_cm")} />
              </div>
              <Card>
                <CardHeader>
                  <CardTitle>Histórico</CardTitle>
                </CardHeader>
                <CardContent className="overflow-x-auto px-0 pb-2">
                  <table className="w-full min-w-[720px] text-sm">
                    <thead>
                      <tr className="border-b border-sand-200 text-left text-xs text-ink-muted">
                        {["Fecha", "Peso", "Altura", "IMC", "% grasa", "M. muscular", "Cintura", "Cadera", "Otros", "Origen", ""].map((h) => (
                          <th key={h} className="px-3 py-2 font-medium first:pl-5">
                            {h}
                          </th>
                        ))}
                      </tr>
                    </thead>
                    <tbody className="tabular-nums">
                      {[...filteredMs].reverse().map((m) => (
                        <tr key={m.id} className="border-b border-sand-100 last:border-0">
                          <td className="px-3 py-2 pl-5 whitespace-nowrap">{formatDate(m.measured_at)}</td>
                          <td className="px-3 py-2">{formatNumber(m.weight_kg)}</td>
                          <td className="px-3 py-2">{formatNumber(m.height_cm)}</td>
                          <td className="px-3 py-2">{formatNumber(m.bmi)}</td>
                          <td className="px-3 py-2">{formatNumber(m.body_fat_pct)}</td>
                          <td className="px-3 py-2">{formatNumber(m.muscle_mass_kg)}</td>
                          <td className="px-3 py-2">{formatNumber(m.waist_cm)}</td>
                          <td className="px-3 py-2">{formatNumber(m.hip_cm)}</td>
                          <td className="px-3 py-2 text-xs text-ink-muted">
                            {Object.entries((m.other_perimeters ?? {}) as Record<string, number>)
                              .map(([k, v]) => `${k} ${formatNumber(v)}`)
                              .join(" · ") || "—"}
                          </td>
                          <td className="px-3 py-2">
                            <Badge tone={m.source === "patient" ? "info" : "neutral"}>{m.source === "patient" ? "Paciente" : "Consulta"}</Badge>
                          </td>
                          <td className="px-3 py-2 text-right">
                            <RowDelete
                              action={deleteMeasurement.bind(null, patient.id, m.id)}
                              title="Eliminar medición"
                              description={`Se eliminará la medición del ${formatDate(m.measured_at)}.`}
                            />
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </CardContent>
              </Card>
            </>
          )}
        </div>
      )}

      {tab === "requerimientos" && (
        <RequirementsCalculator
          patient={
            {
              sex: patient.sex,
              age,
              weightKg: lastWeight,
              heightCm: lastHeight,
              bodyFatPct: lastFat,
              activityLevel: patient.activity_level,
              goals: patient.goals,
              pregnancy,
              trainingHoursPerWeek: patient.is_athlete ? patient.training_hours_per_week : null,
              ketogenic: patient.diet_type === "keto",
              fasting:
                patient.fasting_enabled && patient.eating_window_start && patient.eating_window_end
                  ? {
                      start: patient.eating_window_start.slice(0, 5),
                      end: patient.eating_window_end.slice(0, 5),
                      meals: patient.fasting_meals ?? 3,
                    }
                  : null,
            } satisfies CalculatorPatient
          }
        />
      )}

      {tab === "notas" && <NotesTab patientId={patient.id} />}
      {tab === "privacidad" && (
        <PrivacyTab
          patientId={patient.id}
          hasPortal={!!patient.user_id}
          email={patient.email}
          selfMeasurement={patient.self_measurement}
          showProgress={patient.portal_show_progress}
        />
      )}
    </>
  );
}

const PERIODS = [
  { key: "3m", label: "3 meses", days: 92 },
  { key: "6m", label: "6 meses", days: 183 },
  { key: "12m", label: "12 meses", days: 366 },
  { key: "todo", label: "Todo", days: null },
] as const;

function filterMeasurements<T extends { measured_at: string; source: string }>(ms: T[], periodo: string, origen: string): T[] {
  const days = PERIODS.find((p) => p.key === periodo)?.days ?? null;
  const from = isoDaysAgo(days);
  return ms.filter((m) => (!from || m.measured_at >= from) && (origen === "todas" || (origen === "paciente" ? m.source === "patient" : m.source === "nutritionist")));
}

function HistoryFilters({ patientId, periodo, origen, count, total }: { patientId: string; periodo: string; origen: string; count: number; total: number }) {
  const href = (p: string, o: string) => `/pacientes/${patientId}?tab=antropometria&periodo=${p}&origen=${o}`;
  const seg = (active: boolean) =>
    cn("rounded px-2.5 py-1 text-xs font-medium", active ? "bg-white text-ink shadow-[0_0_0_1px_var(--color-sand-200)]" : "text-ink-muted hover:text-ink");
  return (
    <div className="flex flex-wrap items-center gap-3">
      <div className="flex gap-0.5 rounded-md bg-sand-100 p-0.5" aria-label="Periodo">
        {PERIODS.map((p) => (
          <Link key={p.key} href={href(p.key, origen)} className={seg(periodo === p.key)} aria-current={periodo === p.key ? "true" : undefined}>
            {p.label}
          </Link>
        ))}
      </div>
      <div className="flex gap-0.5 rounded-md bg-sand-100 p-0.5" aria-label="Origen">
        {[
          ["todas", "Todas"],
          ["consulta", "En consulta"],
          ["paciente", "Del paciente"],
        ].map(([k, l]) => (
          <Link key={k} href={href(periodo, k)} className={seg(origen === k)} aria-current={origen === k ? "true" : undefined}>
            {l}
          </Link>
        ))}
      </div>
      <span className="text-xs text-ink-faint">
        {count} de {total} mediciones
      </span>
    </div>
  );
}

function series(ms: Array<Record<string, unknown>>, key: string): MetricPoint[] {
  return ms
    .filter((m) => m[key] != null)
    .map((m) => ({ date: String(m.measured_at), value: Number(m[key]) }));
}

function Section({ title, children, id }: { title: string; children: React.ReactNode; id?: string }) {
  return (
    <section id={id} className="scroll-mt-20 py-5 first:pt-0">
      <h2 className="mb-3 text-[13px] font-semibold text-ink">{title}</h2>
      {children}
    </section>
  );
}

function Item({ label, value }: { label: string; value: React.ReactNode }) {
  return <Property label={label}>{value || null}</Property>;
}

const yes = (b?: boolean) => (b ? "Sí" : null);

function FemaleSummary({ fh }: { fh: Partial<FemaleHealth> }) {
  const cycle = { regular: "Regular", irregular: "Irregular", ausente: "Ausente" } as const;
  const meno = { no: "Premenopausia", perimenopausia: "Perimenopausia", menopausia: "Menopausia" } as const;
  const bone = { sin_riesgo: "Sin riesgo conocido", riesgo: "Riesgo", osteopenia: "Osteopenia", osteoporosis: "Osteoporosis" } as const;
  const conditions = [fh.pcos && "SOP", fh.endometriosis && "Endometriosis", fh.hot_flashes && "Bochornos"].filter(Boolean).join(", ");
  return (
    <>
      <Item label="Ciclo menstrual" value={fh.menstrual_cycle ? cycle[fh.menstrual_cycle] : null} />
      <Item label="Síntomas premenstruales" value={fh.pms_symptoms} />
      <Item label="Anticonceptivos" value={fh.contraceptives ? fh.contraceptive_type || "Sí" : null} />
      <Item label="Embarazo / lactancia" value={[fh.pregnant && `Embarazo (semana ${fh.pregnancy_week})`, fh.lactating && `Lactancia (${fh.lactation_months ?? "?"} meses)`].filter(Boolean).join(" · ") || null} />
      <Item label="Etapa hormonal" value={fh.menopause_status ? meno[fh.menopause_status] : null} />
      <Item label="Salud ósea" value={fh.bone_health ? bone[fh.bone_health] : null} />
      <Item label="Otras condiciones" value={conditions || null} />
    </>
  );
}

function MaleSummary({ mh }: { mh: Partial<MaleHealth> }) {
  const prostate = { sin_alteraciones: "Sin alteraciones", hbp: "Hiperplasia benigna", en_seguimiento: "En seguimiento", otro: "Otro" } as const;
  const visceral = { no_valorada: "No valorada", baja: "Baja", moderada: "Moderada", elevada: "Elevada" } as const;
  return (
    <>
      <Item label="Salud prostática" value={[mh.prostate_status && prostate[mh.prostate_status], mh.prostate_notes].filter(Boolean).join(" · ") || null} />
      <Item label="Energía / libido" value={mh.energy_level || mh.libido_level ? `${mh.energy_level ?? "—"} / ${mh.libido_level ?? "—"} (1-5)` : null} />
      <Item label="Antecedentes cardiovasculares" value={mh.cardiovascular_history ? mh.cardiovascular_notes || "Sí" : yes(false)} />
      <Item label="Grasa visceral" value={mh.visceral_fat ? visceral[mh.visceral_fat] : null} />
    </>
  );
}

async function NotesTab({ patientId }: { patientId: string }) {
  const supabase = await createClient();
  const { data: notes } = await supabase
    .from("consultation_notes")
    .select("id, note_date, title, content, created_at")
    .eq("patient_id", patientId)
    .order("note_date", { ascending: false })
    .order("created_at", { ascending: false });
  return (
    <div className="grid gap-6">
      <Card>
        <CardHeader>
          <CardTitle>Nueva nota de consulta</CardTitle>
        </CardHeader>
        <CardContent>
          <NoteForm action={addNote.bind(null, patientId)} />
        </CardContent>
      </Card>
      {!notes?.length ? (
        <EmptyState icon={NotebookPen} title="Sin notas" description="Registra lo tratado en cada consulta." />
      ) : (
        <ol className="grid gap-3">
          {notes.map((n) => (
            <li key={n.id}>
              <Card>
                <CardContent className="grid gap-2">
                  <div className="flex items-start justify-between gap-3">
                    <div>
                      <p className="font-medium">{n.title ?? "Nota de consulta"}</p>
                      <p className="text-xs text-ink-muted">{formatDate(n.note_date)}</p>
                    </div>
                    <RowDelete action={deleteNote.bind(null, patientId, n.id)} title="Eliminar nota" description="La nota se eliminará definitivamente." />
                  </div>
                  <p className="whitespace-pre-line text-sm text-ink-soft">{n.content}</p>
                </CardContent>
              </Card>
            </li>
          ))}
        </ol>
      )}
    </div>
  );
}

const AUDIT_ACTION: Record<string, string> = { insert: "Creación", update: "Modificación", delete: "Eliminación" };
const AUDIT_TABLE: Record<string, string> = {
  patients: "Ficha",
  measurements: "Medición",
  consultation_notes: "Nota",
  consents: "Consentimiento",
};

async function PrivacyTab({
  patientId,
  hasPortal,
  email,
  selfMeasurement,
  showProgress,
}: {
  patientId: string;
  hasPortal: boolean;
  email: string | null;
  selfMeasurement: string;
  showProgress: boolean;
}) {
  const supabase = await createClient();
  const [{ data: consents }, { data: childIds }] = await Promise.all([
    supabase.from("consents").select("consent_type, granted, version, recorded_at, notes").eq("patient_id", patientId).order("recorded_at", { ascending: false }),
    Promise.all([
      supabase.from("measurements").select("id").eq("patient_id", patientId),
      supabase.from("consultation_notes").select("id").eq("patient_id", patientId),
      supabase.from("consents").select("id").eq("patient_id", patientId),
    ]).then((rs) => ({ data: rs.flatMap((r) => (r.data ?? []).map((x) => x.id)) })),
  ]);
  const ids = [patientId, ...(childIds ?? [])];
  const { data: audit } = await supabase
    .from("audit_log")
    .select("id, action, table_name, changed_fields, created_at")
    .in("record_id", ids.slice(0, 300))
    .order("created_at", { ascending: false })
    .limit(30);

  const latest: Record<string, ConsentRow | undefined> = {};
  for (const c of consents ?? []) latest[c.consent_type] ??= c;

  return (
    <div className="grid gap-6 lg:grid-cols-2">
      <Card className="lg:col-span-2">
        <CardHeader>
          <CardTitle>Consentimientos (RGPD)</CardTitle>
          <CardDescription>Cada cambio queda registrado con fecha y versión del texto.</CardDescription>
        </CardHeader>
        <CardContent className="py-0">
          <ConsentPanel patientId={patientId} latest={latest} />
        </CardContent>
      </Card>
      <Card>
        <CardHeader>
          <CardTitle>Acceso al portal</CardTitle>
        </CardHeader>
        <CardContent className="grid gap-4 text-[13px] text-ink-soft">
          <p>
            {hasPortal
              ? `El paciente tiene acceso con ${email}. Nunca ve tus notas internas.`
              : "Sin acceso. Usa «Invitar al portal» en la cabecera para enviarle una invitación por correo."}
          </p>
          <PortalSettings patientId={patientId} selfMeasurement={selfMeasurement} showProgress={showProgress} />
        </CardContent>
      </Card>
      <Card>
        <CardHeader>
          <CardTitle>Registro de actividad</CardTitle>
          <CardDescription>Últimas 30 acciones sobre esta ficha. No contiene datos clínicos.</CardDescription>
        </CardHeader>
        <CardContent>
          {!audit?.length ? (
            <p className="text-sm text-ink-muted">Sin actividad registrada.</p>
          ) : (
            <ul className="grid gap-2 text-sm">
              {audit.map((a) => (
                <li key={a.id} className="flex justify-between gap-3">
                  <span>
                    {AUDIT_ACTION[a.action] ?? a.action} · {AUDIT_TABLE[a.table_name] ?? a.table_name}
                    {a.changed_fields?.length ? <span className="text-ink-muted"> ({a.changed_fields.length} campos)</span> : null}
                  </span>
                  <time className="shrink-0 text-xs text-ink-muted">{new Date(a.created_at).toLocaleString("es-ES")}</time>
                </li>
              ))}
            </ul>
          )}
        </CardContent>
      </Card>
    </div>
  );
}
