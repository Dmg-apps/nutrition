"use server";

import { revalidatePath } from "next/cache";
import { z } from "zod";
import { AiNotConfiguredError, AiUnavailableError } from "@/lib/ai/gemini";
import { requireNutritionist } from "@/lib/auth";
import { extractLabDocument, interpretLabResults } from "@/lib/labs/ai";
import { labStatus, parseLabNumber, parseRange } from "@/lib/labs/parse";
import { ageInYears } from "@/lib/nutrition/anthropometry";
import { createClient } from "@/lib/supabase/server";
import type { Json } from "@/lib/supabase/database.types";
import type { ActionState } from "@/lib/validation";

const uuid = z.uuid();
const MIME = ["application/pdf", "image/jpeg", "image/png", "image/webp"] as const;

export async function registerLabUpload(input: {
  patientId: string;
  path: string;
  fileName: string;
  mime: string;
  size: number;
  docType: string;
}): Promise<ActionState & { id?: string }> {
  const user = await requireNutritionist();
  const parsed = z
    .object({
      patientId: uuid,
      path: z.string().regex(/^[0-9a-f-]{36}\/[0-9a-f-]{36}\/[0-9a-f-]{36}\.(pdf|jpg|jpeg|png|webp)$/),
      fileName: z.string().min(1).max(200),
      mime: z.enum(MIME),
      size: z.number().int().min(1).max(10 * 1024 * 1024),
      docType: z.enum(["analitica_sangre", "analitica_orina", "informe_medico", "otro"]),
    })
    .safeParse(input);
  if (!parsed.success || !parsed.data.path.startsWith(`${user.clinicId}/${parsed.data.patientId}/`)) {
    return { ok: false, message: "Archivo no válido." };
  }
  const d = parsed.data;
  const supabase = await createClient();
  const { data, error } = await supabase
    .from("lab_reports")
    .insert({ patient_id: d.patientId, clinic_id: user.clinicId, file_path: d.path, file_name: d.fileName, mime_type: d.mime, size_bytes: d.size, doc_type: d.docType })
    .select("id")
    .single();
  if (error || !data) {
    await supabase.storage.from("lab-documents").remove([d.path]);
    return { ok: false, message: "No se pudo registrar el documento." };
  }
  revalidatePath("/analiticas");
  revalidatePath(`/pacientes/${d.patientId}`);
  return { ok: true, id: data.id };
}


function bytesToBase64(bytes: Uint8Array): string {
  let bin = "";
  const chunk = 0x8000;
  for (let i = 0; i < bytes.length; i += chunk) bin += String.fromCharCode(...bytes.subarray(i, i + chunk));
  return btoa(bin);
}

function aiError(e: unknown): string {
  if (e instanceof AiNotConfiguredError || e instanceof AiUnavailableError) return e.message;
  return "No se pudo procesar el documento con IA.";
}

/** Paso 1: extracción con IA (transcripción). El estado lo calcula el código. */
export async function extractLabReport(reportId: string): Promise<ActionState> {
  await requireNutritionist();
  if (!uuid.safeParse(reportId).success) return { ok: false, message: "Informe no válido" };
  const supabase = await createClient();
  const { data: report } = await supabase.from("lab_reports").select("id, patient_id, file_path, mime_type, status").eq("id", reportId).maybeSingle();
  if (!report) return { ok: false, message: "Informe no encontrado." };
  if (report.status === "confirmado") return { ok: false, message: "Los resultados ya están confirmados." };
  const { data: file, error: dlError } = await supabase.storage.from("lab-documents").download(report.file_path);
  if (dlError || !file) return { ok: false, message: "No se pudo leer el documento." };

  try {
    const { data, model } = await extractLabDocument(bytesToBase64(new Uint8Array(await file.arrayBuffer())), report.mime_type);
    const rows = (data.resultados ?? []).slice(0, 150).map((r) => {
      const value = parseLabNumber(r.valor);
      const range = parseRange(r.rango_referencia);
      return {
        biomarker: String(r.biomarcador).slice(0, 120),
        value_num: value,
        value_text: value === null ? String(r.valor).slice(0, 80) : "",
        unit: String(r.unidad ?? "").slice(0, 40),
        ref_low: range.low,
        ref_high: range.high,
        ref_text: String(r.rango_referencia ?? "").slice(0, 80),
        status: labStatus(value, range.low, range.high),
        source_page: Number.isInteger(r.pagina) ? r.pagina : null,
        edited: false,
      };
    });
    const { error } = await supabase.rpc("save_lab_results", { p_report: reportId, p_results: rows as unknown as Json, p_confirm: false });
    if (error) throw new Error(error.message);
    await supabase
      .from("lab_reports")
      .update({
        status: "extraido",
        error_message: null,
        ai_model: model,
        lab_name: data.laboratorio?.slice(0, 200) || null,
        report_date: /^\d{4}-\d{2}-\d{2}$/.test(data.fecha_informe ?? "") ? data.fecha_informe : null,
        doc_type: data.tipo_documento,
      })
      .eq("id", reportId);
    revalidatePath(`/analiticas/${reportId}`);
    return { ok: true, message: rows.length ? `Se han extraído ${rows.length} resultados. Revísalos y confírmalos.` : "No se encontraron resultados legibles en el documento." };
  } catch (e) {
    await supabase.from("lab_reports").update({ status: "error", error_message: aiError(e).slice(0, 500) }).eq("id", reportId);
    revalidatePath(`/analiticas/${reportId}`);
    return { ok: false, message: aiError(e) };
  }
}

const rowSchema = z.object({
  biomarker: z.string().trim().min(1, "Nombre obligatorio").max(120),
  value: z.string().trim().max(80),
  unit: z.string().trim().max(40),
  ref_text: z.string().trim().max(80),
  ai_comment: z.string().max(600).optional().default(""),
  source_page: z.number().int().nullable().optional(),
  edited: z.boolean().optional().default(false),
});

/** Guarda (y opcionalmente confirma) los resultados. El estado se recalcula en el servidor. */
export async function saveLabResults(reportId: string, rows: unknown, confirm: boolean): Promise<ActionState> {
  await requireNutritionist();
  if (!uuid.safeParse(reportId).success) return { ok: false, message: "Informe no válido" };
  const parsed = z.array(rowSchema).max(200).safeParse(rows);
  if (!parsed.success) return { ok: false, message: "Hay filas incompletas: cada resultado necesita un nombre." };
  const payload = parsed.data.map((r) => {
    const value = parseLabNumber(r.value);
    const range = parseRange(r.ref_text);
    return {
      biomarker: r.biomarker,
      value_num: value,
      value_text: value === null ? r.value : "",
      unit: r.unit,
      ref_low: range.low,
      ref_high: range.high,
      ref_text: r.ref_text,
      status: labStatus(value, range.low, range.high),
      ai_comment: r.ai_comment,
      source_page: r.source_page ?? null,
      edited: r.edited,
    };
  });
  const supabase = await createClient();
  const { error } = await supabase.rpc("save_lab_results", { p_report: reportId, p_results: payload as unknown as Json, p_confirm: confirm });
  if (error) return { ok: false, message: "No se pudo guardar." };
  if (!confirm) await supabase.from("lab_reports").update({ status: "extraido" }).eq("id", reportId).neq("status", "confirmado");
  revalidatePath(`/analiticas/${reportId}`);
  return { ok: true, message: confirm ? "Resultados confirmados. Ya pueden usarse en los planes del paciente." : "Cambios guardados." };
}

/** Paso 2: interpretación con IA sobre resultados confirmados. */
export async function interpretLabReport(reportId: string): Promise<ActionState> {
  await requireNutritionist();
  if (!uuid.safeParse(reportId).success) return { ok: false, message: "Informe no válido" };
  const supabase = await createClient();
  const { data: report } = await supabase
    .from("lab_reports")
    .select("id, status, patient_id, patient:patients(birth_date, sex, diet_type, goals, female_health, is_athlete), lab_results(id, biomarker, value_num, value_text, unit, ref_text, status)")
    .eq("id", reportId)
    .maybeSingle();
  if (!report) return { ok: false, message: "Informe no encontrado." };
  if (report.status !== "confirmado") return { ok: false, message: "Confirma primero los resultados: la interpretación se hace sobre datos verificados." };
  const p = report.patient as unknown as { birth_date: string; sex: string; diet_type: string; goals: string[]; female_health: { pregnant?: boolean; lactating?: boolean; menopause_status?: string }; is_athlete: boolean };
  try {
    const { data } = await interpretLabResults({
      profile: {
        edad: ageInYears(p.birth_date),
        sexo: p.sex === "female" ? "mujer" : "hombre",
        etapa: p.female_health?.pregnant ? "embarazo" : p.female_health?.lactating ? "lactancia" : (p.female_health?.menopause_status ?? "no aplica"),
        dieta: p.diet_type,
        objetivos: p.goals,
        deportista: p.is_athlete,
      },
      results: report.lab_results.map((r) => ({
        biomarcador: r.biomarker,
        valor: r.value_num !== null ? String(r.value_num) : (r.value_text ?? ""),
        unidad: r.unit ?? "",
        rango: r.ref_text ?? "",
        estado: r.status,
      })),
    });
    const norm = (s: string) => s.toLowerCase().normalize("NFD").replace(/[̀-ͯ]/g, "").trim();
    for (const point of data.puntos ?? []) {
      const match = report.lab_results.find((r) => norm(r.biomarker) === norm(point.biomarcador));
      if (match) await supabase.from("lab_results").update({ ai_comment: point.comentario.slice(0, 600) }).eq("id", match.id);
    }
    await supabase
      .from("lab_reports")
      .update({
        interpretation: { resumen: data.resumen?.slice(0, 2000) ?? "", a_valorar: (data.a_valorar ?? []).slice(0, 10).map((s) => s.slice(0, 400)) } as unknown as Json,
        interpreted_at: new Date().toISOString(),
      })
      .eq("id", reportId);
    revalidatePath(`/analiticas/${reportId}`);
    return { ok: true, message: "Interpretación generada. Revísala: es orientativa." };
  } catch (e) {
    return { ok: false, message: aiError(e) };
  }
}

export async function deleteLabReport(reportId: string): Promise<ActionState> {
  await requireNutritionist();
  if (!uuid.safeParse(reportId).success) return { ok: false, message: "Informe no válido" };
  const supabase = await createClient();
  const { data: r } = await supabase.from("lab_reports").select("file_path, patient_id").eq("id", reportId).maybeSingle();
  if (!r) return { ok: false, message: "Informe no encontrado." };
  const { error } = await supabase.from("lab_reports").delete().eq("id", reportId);
  if (error) return { ok: false, message: "No se pudo eliminar." };
  await supabase.storage.from("lab-documents").remove([r.file_path]);
  revalidatePath("/analiticas");
  revalidatePath(`/pacientes/${r.patient_id}`);
  return { ok: true, message: "Documento eliminado." };
}
