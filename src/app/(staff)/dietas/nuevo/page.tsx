import type { Metadata } from "next";
import { NewPlanForm, type PatientOption } from "@/components/diets/new-plan-form";
import { PageHeader } from "@/components/ui/misc";
import { aiConfigured } from "@/lib/ai/gemini";
import { createClient } from "@/lib/supabase/server";

export const metadata: Metadata = { title: "Nuevo plan" };

export default async function NewPlanPage({ searchParams }: { searchParams: Promise<{ paciente?: string }> }) {
  const { paciente } = await searchParams;
  const supabase = await createClient();
  const [{ data: patients }, { data: measured }, { data: consents }] = await Promise.all([
    supabase
      .from("patients")
      .select("id, first_name, last_name, goals, fasting_enabled, eating_window_start, eating_window_end")
      .is("archived_at", null)
      .order("last_name"),
    supabase.from("measurements").select("patient_id").not("weight_kg", "is", null).not("height_cm", "is", null),
    supabase.from("consents").select("patient_id, granted, recorded_at").eq("consent_type", "tratamiento_ia").order("recorded_at", { ascending: false }),
  ]);
  const measuredSet = new Set((measured ?? []).map((m) => m.patient_id));
  const consentMap = new Map<string, boolean>();
  for (const c of consents ?? []) if (!consentMap.has(c.patient_id)) consentMap.set(c.patient_id, c.granted);
  const options: PatientOption[] = (patients ?? []).map((p) => ({
    id: p.id,
    name: `${p.last_name}, ${p.first_name}`,
    firstGoal: p.goals[0] ?? "mantenimiento",
    hasMeasurement: measuredSet.has(p.id),
    aiConsent: consentMap.get(p.id) === true,
    fasting: p.fasting_enabled && p.eating_window_start && p.eating_window_end ? `${p.eating_window_start.slice(0, 5)}–${p.eating_window_end.slice(0, 5)}` : null,
  }));

  return (
    <>
      <PageHeader
        title="Nuevo plan nutricional"
        description="Los requerimientos los calcula el motor determinista. Los alimentos con alérgenos, fuera de su tipo de dieta o que no le gustan se excluyen antes de proponer nada."
      />
      <NewPlanForm patients={options} initialPatient={options.some((o) => o.id === paciente) ? paciente! : ""} aiReady={aiConfigured()} />
    </>
  );
}
