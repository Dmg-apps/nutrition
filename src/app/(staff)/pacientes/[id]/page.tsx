import { ArrowLeft, NotebookPen, Ruler } from "lucide-react";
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
import { RequirementsCalculator, type CalculatorPatient } from "@/components/patients/requirements-calculator";
import { RowDelete } from "@/components/patients/row-delete";
import { Badge } from "@/components/ui/badge";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Alert, EmptyState } from "@/components/ui/misc";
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
import { cn, formatDate, formatNumber, initials } from "@/lib/utils";

export const metadata: Metadata = { title: "Ficha del paciente" };

const TABS = [
  { key: "resumen", label: "Resumen" },
  { key: "antropometria", label: "Antropometría" },
  { key: "requerimientos", label: "Requerimientos" },
  { key: "notas", label: "Notas" },
  { key: "privacidad", label: "Privacidad y acceso" },
] as const;
type TabKey = (typeof TABS)[number]["key"];

type Params = { params: Promise<{ id: string }>; searchParams: Promise<{ tab?: string; creado?: string; guardado?: string }> };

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

  const age = ageInYears(patient.birth_date);
  const fh = patient.female_health as Partial<FemaleHealth>;
  const mh = patient.male_health as Partial<MaleHealth>;
  const ms = measurements ?? [];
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

      <Link href="/pacientes" className="mb-4 inline-flex items-center gap-1 text-sm text-ink-muted hover:text-ink">
        <ArrowLeft className="size-4" /> Pacientes
      </Link>

      <div className="mb-6 flex flex-col gap-4 lg:flex-row lg:items-center lg:justify-between">
        <div className="flex items-center gap-4">
          <span className="flex size-14 items-center justify-center rounded-full bg-sage-200 text-lg font-semibold text-sage-900">
            {initials(patient.first_name, patient.last_name)}
          </span>
          <div>
            <h1 className="text-2xl font-semibold tracking-tight">{fullName}</h1>
            <p className="text-sm text-ink-muted">
              {SEX_LABEL[patient.sex]} · {age} años · {labelOf(DIET_OPTIONS, patient.diet_type)}
            </p>
            <div className="mt-2 flex flex-wrap gap-1.5">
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
        <Alert tone="danger" className="mb-6" title="Alergias e intolerancias">
          {[
            ...patient.allergies.map((a) => labelOf(ALLERGEN_OPTIONS, a)),
            ...patient.intolerances.map((i) => `${labelOf(INTOLERANCE_OPTIONS, i)} (intolerancia)`),
            patient.allergies_other,
          ]
            .filter(Boolean)
            .join(" · ")}
        </Alert>
      )}

      <nav aria-label="Secciones de la ficha" className="-mx-4 mb-6 overflow-x-auto px-4 sm:mx-0 sm:px-0">
        <ul className="flex min-w-max gap-1 border-b border-sand-200">
          {TABS.map((t) => (
            <li key={t.key}>
              <Link
                href={`/pacientes/${id}?tab=${t.key}`}
                aria-current={tab === t.key ? "page" : undefined}
                className={cn(
                  "-mb-px inline-block border-b-2 px-3 py-2.5 text-sm font-medium transition-colors",
                  tab === t.key ? "border-sage-700 text-sage-900" : "border-transparent text-ink-muted hover:text-ink",
                )}
              >
                {t.label}
              </Link>
            </li>
          ))}
        </ul>
      </nav>

      {tab === "resumen" && (
        <div className="grid gap-6 lg:grid-cols-3">
          <Card className="lg:col-span-2">
            <CardHeader>
              <CardTitle>Datos clínicos</CardTitle>
            </CardHeader>
            <CardContent>
              <dl className="grid gap-x-6 gap-y-4 sm:grid-cols-2">
                <Item label="Fecha de nacimiento" value={`${formatDate(patient.birth_date)} (${age} años)`} />
                <Item label="Ocupación" value={patient.occupation} />
                <Item label="Actividad física" value={labelOf(ACTIVITY_OPTIONS, patient.activity_level)} />
                {patient.is_athlete && (
                  <Item label="Deporte" value={`${patient.sport ?? "—"} · ${formatNumber(patient.training_hours_per_week, "h/semana")}`} />
                )}
                <Item label="Medicación" value={patient.medication} wide />
                <Item label="Antecedentes personales" value={patient.medical_history} wide />
                <Item label="Antecedentes familiares" value={patient.family_history} wide />
                <Item label="Sueño" value={patient.sleep_quality ? SLEEP_LABEL[patient.sleep_quality] : null} />
                <Item label="Estrés" value={patient.stress_level ? STRESS_LABEL[patient.stress_level] : null} />
                <Item label="Hidratación" value={formatNumber(patient.hydration_liters, "L/día")} />
                <Item label="Aversiones" value={patient.aversions.length ? patient.aversions.join(", ") : null} />
                {patient.fasting_enabled && patient.eating_window_start && patient.eating_window_end && (
                  <Item
                    label="Ayuno intermitente"
                    value={`${patient.fasting_hours} h de ayuno · ventana ${patient.eating_window_start.slice(0, 5)}–${patient.eating_window_end.slice(0, 5)} (${eatingHours(patient.eating_window_start, patient.eating_window_end)} h) · ${patient.fasting_meals} comidas`}
                    wide
                  />
                )}
                {patient.sex === "female" && <FemaleSummary fh={fh} />}
                {patient.sex === "male" && <MaleSummary mh={mh} />}
                <Item label="Otros datos clínicos" value={patient.other_clinical} wide />
              </dl>
            </CardContent>
          </Card>
          <div className="grid content-start gap-6">
            <Card>
              <CardHeader>
                <CardTitle>Última antropometría</CardTitle>
                <CardDescription>{latest ? formatDate(latest.measured_at) : "Sin mediciones"}</CardDescription>
              </CardHeader>
              <CardContent className="grid grid-cols-2 gap-4">
                <Item label="Peso" value={formatNumber(lastWeight, "kg")} />
                <Item label="IMC" value={lastBmi ? `${formatNumber(lastBmi)}${age >= 18 ? ` · ${BMI_CATEGORY_LABEL[bmiCategory(lastBmi)]}` : ""}` : null} />
                <Item label="% grasa" value={formatNumber(lastFat, "%")} />
                <Item
                  label="Cintura"
                  value={
                    lastWaist
                      ? `${formatNumber(lastWaist, "cm")} · riesgo ${waistRisk(patient.sex, lastWaist).replace("_", " ")}`
                      : null
                  }
                />
                {lastWaist && lastHip && <Item label="Índice cintura/cadera" value={formatNumber(waistHipRatio(lastWaist, lastHip))} />}
              </CardContent>
            </Card>
            <Card>
              <CardHeader>
                <CardTitle>Objetivos</CardTitle>
              </CardHeader>
              <CardContent className="grid gap-3">
                {patient.goals.length ? (
                  <div className="flex flex-wrap gap-1.5">
                    {patient.goals.map((g) => (
                      <Badge key={g} tone="sage">
                        {labelOf(GOAL_OPTIONS, g)}
                      </Badge>
                    ))}
                  </div>
                ) : (
                  <p className="text-sm text-ink-muted">Sin objetivos definidos.</p>
                )}
                {patient.goals_notes && <p className="whitespace-pre-line text-sm text-ink-soft">{patient.goals_notes}</p>}
              </CardContent>
            </Card>
          </div>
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
              <div className="grid gap-4 md:grid-cols-2">
                <MetricChart title="Peso" unit="kg" data={series(ms, "weight_kg")} />
                <MetricChart title="IMC" unit="" data={series(ms, "bmi")} />
                <MetricChart title="Grasa corporal" unit="%" data={series(ms, "body_fat_pct")} />
                <MetricChart title="Masa muscular" unit="kg" data={series(ms, "muscle_mass_kg")} />
                <MetricChart title="Cintura" unit="cm" data={series(ms, "waist_cm")} />
                <MetricChart title="Cadera" unit="cm" data={series(ms, "hip_cm")} />
              </div>
              <Card>
                <CardHeader>
                  <CardTitle>Histórico</CardTitle>
                </CardHeader>
                <CardContent className="overflow-x-auto px-0 pb-2">
                  <table className="w-full min-w-[720px] text-sm">
                    <thead>
                      <tr className="border-b border-sand-200 text-left text-xs uppercase tracking-wide text-ink-muted">
                        {["Fecha", "Peso", "Altura", "IMC", "% grasa", "M. muscular", "Cintura", "Cadera", "Otros", "Origen", ""].map((h) => (
                          <th key={h} className="px-3 py-2 font-medium first:pl-5">
                            {h}
                          </th>
                        ))}
                      </tr>
                    </thead>
                    <tbody className="tabular-nums">
                      {[...ms].reverse().map((m) => (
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
      {tab === "privacidad" && <PrivacyTab patientId={patient.id} hasPortal={!!patient.user_id} email={patient.email} />}
    </>
  );
}

function series(ms: Array<Record<string, unknown>>, key: string): MetricPoint[] {
  return ms
    .filter((m) => m[key] != null)
    .map((m) => ({ date: String(m.measured_at), value: Number(m[key]) }));
}

function Item({ label, value, wide }: { label: string; value: React.ReactNode; wide?: boolean }) {
  return (
    <div className={cn(wide && "sm:col-span-2")}>
      <dt className="text-xs font-medium uppercase tracking-wide text-ink-muted">{label}</dt>
      <dd className="mt-0.5 whitespace-pre-line text-sm text-ink">{value === null || value === undefined || value === "" ? "—" : value}</dd>
    </div>
  );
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

async function PrivacyTab({ patientId, hasPortal, email }: { patientId: string; hasPortal: boolean; email: string | null }) {
  const supabase = await createClient();
  const [{ data: consents }, { data: childIds }] = await Promise.all([
    supabase.from("consents").select("consent_type, granted, version, recorded_at").eq("patient_id", patientId).order("recorded_at", { ascending: false }),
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
        <CardContent className="text-sm text-ink-soft">
          {hasPortal
            ? `El paciente tiene acceso con ${email}. Ve sus mediciones y su evolución; nunca tus notas internas.`
            : "Sin acceso. Usa «Invitar al portal» en la cabecera para enviarle una invitación por correo."}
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
