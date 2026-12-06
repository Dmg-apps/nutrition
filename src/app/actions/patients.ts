"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { z } from "zod";
import { fixedMealsSchema, parseFixedMealRequests } from "@/lib/diet/fixed-meals";
import { requireNutritionist } from "@/lib/auth";
import { CONSENT_TYPES, CONSENT_VERSION } from "@/lib/patients/constants";
import { patientFormDataToObject, patientSchema } from "@/lib/patients/schema";
import { createAdminClient } from "@/lib/supabase/admin";
import { siteUrl } from "@/lib/supabase/env";
import { createClient } from "@/lib/supabase/server";
import { fieldErrorsFrom, optionalNumber, optionalText, type ActionState } from "@/lib/validation";

const uuid = z.uuid();

function parsePatient(formData: FormData) {
  return patientSchema.safeParse(patientFormDataToObject(formData));
}

const GENERIC_ERROR = "No se ha podido guardar. Inténtalo de nuevo.";

export async function createPatient(_prev: ActionState, formData: FormData): Promise<ActionState> {
  await requireNutritionist();
  const parsed = parsePatient(formData);
  if (!parsed.success) {
    return { ok: false, message: "Revisa los campos marcados.", fieldErrors: fieldErrorsFrom(parsed.error) };
  }
  const supabase = await createClient();
  // clinic_id y created_by los fija la base de datos (trigger).
  const { data, error } = await supabase
    .from("patients")
    .insert({ ...parsed.data, clinic_id: "00000000-0000-0000-0000-000000000000" })
    .select("id")
    .single();
  if (error || !data) return { ok: false, message: GENERIC_ERROR };
  revalidatePath("/pacientes");
  redirect(`/pacientes/${data.id}?creado=1`);
}

export async function updatePatient(patientId: string, _prev: ActionState, formData: FormData): Promise<ActionState> {
  await requireNutritionist();
  if (!uuid.safeParse(patientId).success) return { ok: false, message: "Paciente no válido" };
  const parsed = parsePatient(formData);
  if (!parsed.success) {
    return { ok: false, message: "Revisa los campos marcados.", fieldErrors: fieldErrorsFrom(parsed.error) };
  }
  const supabase = await createClient();
  const { data, error } = await supabase.from("patients").update(parsed.data).eq("id", patientId).select("id");
  if (error) return { ok: false, message: GENERIC_ERROR };
  if (!data?.length) return { ok: false, message: "Paciente no encontrado." };
  revalidatePath(`/pacientes/${patientId}`);
  redirect(`/pacientes/${patientId}?guardado=1`);
}

export async function setPatientArchived(patientId: string, archived: boolean): Promise<ActionState> {
  await requireNutritionist();
  if (!uuid.safeParse(patientId).success) return { ok: false, message: "Paciente no válido" };
  const supabase = await createClient();
  const { error } = await supabase
    .from("patients")
    .update({ archived_at: archived ? new Date().toISOString() : null })
    .eq("id", patientId);
  if (error) return { ok: false, message: GENERIC_ERROR };
  revalidatePath("/pacientes");
  revalidatePath(`/pacientes/${patientId}`);
  return { ok: true, message: archived ? "Paciente archivado." : "Paciente restaurado." };
}

/**
 * Supresión definitiva (derecho de supresión, art. 17 RGPD). Borra la ficha
 * y, en cascada, mediciones, notas y consentimientos. También elimina la
 * cuenta de acceso al portal, si existía. El registro de auditoría conserva
 * únicamente que la ficha existió y fue borrada (sin datos clínicos).
 */
export async function deletePatient(patientId: string): Promise<ActionState> {
  await requireNutritionist();
  if (!uuid.safeParse(patientId).success) return { ok: false, message: "Paciente no válido" };
  const supabase = await createClient();
  // Leer primero con RLS garantiza que pertenece a la consulta del usuario.
  const { data: patient } = await supabase.from("patients").select("id, user_id").eq("id", patientId).maybeSingle();
  if (!patient) return { ok: false, message: "Paciente no encontrado." };

  const { error } = await supabase.from("patients").delete().eq("id", patientId);
  if (error) return { ok: false, message: GENERIC_ERROR };
  if (patient.user_id) {
    await createAdminClient().auth.admin.deleteUser(patient.user_id);
  }
  revalidatePath("/pacientes");
  redirect("/pacientes?eliminado=1");
}

/**
 * Invita al paciente a su portal. Usa la clave secreta solo para crear la
 * cuenta y vincularla, tras comprobar con RLS que el paciente es de la consulta.
 */
export async function invitePatient(patientId: string): Promise<ActionState> {
  const user = await requireNutritionist();
  if (!uuid.safeParse(patientId).success) return { ok: false, message: "Paciente no válido" };
  const supabase = await createClient();
  const { data: patient } = await supabase
    .from("patients")
    .select("id, clinic_id, email, first_name, last_name, user_id")
    .eq("id", patientId)
    .maybeSingle();
  if (!patient) return { ok: false, message: "Paciente no encontrado." };
  if (patient.user_id) return { ok: false, message: "Este paciente ya tiene acceso al portal." };
  if (!patient.email) return { ok: false, message: "Añade un correo electrónico a la ficha antes de invitar." };
  if (patient.clinic_id !== user.clinicId) return { ok: false, message: "Paciente no válido" };

  const admin = createAdminClient();
  const { data: invited, error } = await admin.auth.admin.inviteUserByEmail(patient.email, {
    redirectTo: `${siteUrl()}/auth/callback`,
  });
  if (error || !invited.user) {
    return {
      ok: false,
      message:
        error?.code === "email_exists"
          ? "Ya existe una cuenta con ese correo."
          : "No se pudo enviar la invitación. Revisa el correo del paciente.",
    };
  }
  const { error: profileError } = await admin.from("profiles").insert({
    id: invited.user.id,
    clinic_id: patient.clinic_id,
    role: "patient",
    full_name: `${patient.first_name} ${patient.last_name}`,
  });
  const { error: linkError } = await admin.from("patients").update({ user_id: invited.user.id }).eq("id", patient.id);
  if (profileError || linkError) {
    await admin.auth.admin.deleteUser(invited.user.id);
    return { ok: false, message: "No se pudo vincular la cuenta. Inténtalo de nuevo." };
  }
  revalidatePath(`/pacientes/${patientId}`);
  return { ok: true, message: `Invitación enviada a ${patient.email}.` };
}

/** Retira el acceso al portal (no borra la ficha clínica). */
export async function revokePortalAccess(patientId: string): Promise<ActionState> {
  await requireNutritionist();
  if (!uuid.safeParse(patientId).success) return { ok: false, message: "Paciente no válido" };
  const supabase = await createClient();
  const { data: patient } = await supabase.from("patients").select("id, user_id").eq("id", patientId).maybeSingle();
  if (!patient?.user_id) return { ok: false, message: "El paciente no tiene acceso al portal." };
  const admin = createAdminClient();
  await admin.from("patients").update({ user_id: null }).eq("id", patient.id);
  await admin.auth.admin.deleteUser(patient.user_id);
  revalidatePath(`/pacientes/${patientId}`);
  return { ok: true, message: "Acceso al portal retirado." };
}

// ---------------------------------------------------------------------------
// Antropometría
// ---------------------------------------------------------------------------
const measurementSchema = z
  .object({
    measured_at: z.iso.date("Fecha no válida"),
    weight_kg: optionalNumber(1, 400, "Peso"),
    height_cm: optionalNumber(40, 250, "Altura"),
    body_fat_pct: optionalNumber(2, 75, "% grasa"),
    muscle_mass_kg: optionalNumber(1, 200, "Masa muscular"),
    waist_cm: optionalNumber(20, 300, "Cintura"),
    hip_cm: optionalNumber(20, 300, "Cadera"),
    arm_cm: optionalNumber(10, 100, "Brazo"),
    thigh_cm: optionalNumber(20, 150, "Muslo"),
    calf_cm: optionalNumber(15, 80, "Gemelo"),
    chest_cm: optionalNumber(40, 250, "Pecho"),
    notes: optionalText(1000),
  })
  .superRefine((m, ctx) => {
    if (new Date(`${m.measured_at}T00:00:00`) > new Date()) {
      ctx.addIssue({ code: "custom", path: ["measured_at"], message: "La fecha no puede ser futura" });
    }
    const values = [m.weight_kg, m.height_cm, m.body_fat_pct, m.muscle_mass_kg, m.waist_cm, m.hip_cm, m.arm_cm, m.thigh_cm, m.calf_cm, m.chest_cm];
    if (values.every((v) => v == null)) {
      ctx.addIssue({ code: "custom", path: ["weight_kg"], message: "Introduce al menos una medida" });
    }
  });

export async function addMeasurement(patientId: string, _prev: ActionState, formData: FormData): Promise<ActionState> {
  await requireNutritionist();
  if (!uuid.safeParse(patientId).success) return { ok: false, message: "Paciente no válido" };
  const parsed = measurementSchema.safeParse(Object.fromEntries(formData));
  if (!parsed.success) return { ok: false, message: "Revisa los campos.", fieldErrors: fieldErrorsFrom(parsed.error) };
  const { arm_cm, thigh_cm, calf_cm, chest_cm, ...rest } = parsed.data;
  const other: Record<string, number> = {};
  if (arm_cm != null) other.brazo = arm_cm;
  if (thigh_cm != null) other.muslo = thigh_cm;
  if (calf_cm != null) other.gemelo = calf_cm;
  if (chest_cm != null) other.pecho = chest_cm;

  const supabase = await createClient();
  const { error } = await supabase.from("measurements").insert({
    ...rest,
    other_perimeters: other,
    patient_id: patientId,
    clinic_id: "00000000-0000-0000-0000-000000000000", // lo sobrescribe el trigger
  });
  if (error) return { ok: false, message: GENERIC_ERROR };
  revalidatePath(`/pacientes/${patientId}`);
  return { ok: true, message: "Medición guardada." };
}

export async function deleteMeasurement(patientId: string, measurementId: string): Promise<ActionState> {
  await requireNutritionist();
  if (!uuid.safeParse(patientId).success || !uuid.safeParse(measurementId).success) {
    return { ok: false, message: "Registro no válido" };
  }
  const supabase = await createClient();
  const { error } = await supabase.from("measurements").delete().eq("id", measurementId).eq("patient_id", patientId);
  if (error) return { ok: false, message: GENERIC_ERROR };
  revalidatePath(`/pacientes/${patientId}`);
  return { ok: true, message: "Medición eliminada." };
}

// ---------------------------------------------------------------------------
// Notas de consulta
// ---------------------------------------------------------------------------
const noteSchema = z.object({
  note_date: z.iso.date("Fecha no válida"),
  title: optionalText(160),
  content: z.string().trim().min(1, "Escribe la nota").max(20000),
});

export async function addNote(patientId: string, _prev: ActionState, formData: FormData): Promise<ActionState> {
  await requireNutritionist();
  if (!uuid.safeParse(patientId).success) return { ok: false, message: "Paciente no válido" };
  const parsed = noteSchema.safeParse(Object.fromEntries(formData));
  if (!parsed.success) return { ok: false, fieldErrors: fieldErrorsFrom(parsed.error) };
  const supabase = await createClient();
  const { error } = await supabase.from("consultation_notes").insert({
    ...parsed.data,
    patient_id: patientId,
    clinic_id: "00000000-0000-0000-0000-000000000000",
  });
  if (error) return { ok: false, message: GENERIC_ERROR };
  revalidatePath(`/pacientes/${patientId}`);
  return { ok: true, message: "Nota guardada." };
}

export async function deleteNote(patientId: string, noteId: string): Promise<ActionState> {
  await requireNutritionist();
  if (!uuid.safeParse(patientId).success || !uuid.safeParse(noteId).success) return { ok: false, message: "Nota no válida" };
  const supabase = await createClient();
  const { error } = await supabase.from("consultation_notes").delete().eq("id", noteId).eq("patient_id", patientId);
  if (error) return { ok: false, message: GENERIC_ERROR };
  revalidatePath(`/pacientes/${patientId}`);
  return { ok: true, message: "Nota eliminada." };
}

// ---------------------------------------------------------------------------
// Consentimientos (RGPD)
// ---------------------------------------------------------------------------
const consentSchema = z.object({
  consent_type: z.enum(CONSENT_TYPES.map((c) => c.value) as [string, ...string[]]),
  granted: z.enum(["true", "false"]).transform((v) => v === "true"),
});

export async function recordConsent(patientId: string, formData: FormData): Promise<ActionState> {
  await requireNutritionist();
  if (!uuid.safeParse(patientId).success) return { ok: false, message: "Paciente no válido" };
  const parsed = consentSchema.safeParse(Object.fromEntries(formData));
  if (!parsed.success) return { ok: false, message: "Datos no válidos" };
  const supabase = await createClient();
  const { error } = await supabase.from("consents").insert({
    ...parsed.data,
    version: CONSENT_VERSION,
    patient_id: patientId,
    clinic_id: "00000000-0000-0000-0000-000000000000",
  });
  if (error) return { ok: false, message: GENERIC_ERROR };
  revalidatePath(`/pacientes/${patientId}`);
  return { ok: true, message: parsed.data.granted ? "Consentimiento registrado." : "Revocación registrada." };
}

// ---------------------------------------------------------------------------
// Portal del paciente: ajustes del profesional y revisión de preferencias
// ---------------------------------------------------------------------------
const portalSettingsSchema = z.object({
  self_measurement: z.enum(["desactivado", "libre", "semanal", "quincenal", "mensual"]),
  portal_show_progress: z.enum(["true", "false"]).transform((v) => v === "true"),
});

export async function updatePortalSettings(patientId: string, formData: FormData): Promise<ActionState> {
  await requireNutritionist();
  if (!uuid.safeParse(patientId).success) return { ok: false, message: "Paciente no válido" };
  const parsed = portalSettingsSchema.safeParse(Object.fromEntries(formData));
  if (!parsed.success) return { ok: false, message: "Datos no válidos" };
  const supabase = await createClient();
  const { error } = await supabase.from("patients").update(parsed.data).eq("id", patientId);
  if (error) return { ok: false, message: GENERIC_ERROR };
  revalidatePath(`/pacientes/${patientId}`);
  return { ok: true, message: "Ajustes del portal guardados." };
}

/**
 * Revisa la solicitud del paciente. Con `apply`, la ficha pasa a reflejar lo
 * que propone el paciente (alergias, intolerancias, otras y aversiones): el
 * paciente parte siempre de lo que consta en su ficha, así que su propuesta
 * incluye tanto añadidos como retiradas. Sin `apply`, solo se marca revisada.
 */
export async function reviewPatientPreferences(patientId: string, apply: boolean): Promise<ActionState> {
  await requireNutritionist();
  if (!uuid.safeParse(patientId).success) return { ok: false, message: "Paciente no válido" };
  const supabase = await createClient();
  const { data: prefs } = await supabase.from("patient_preferences").select("*").eq("patient_id", patientId).maybeSingle();
  if (!prefs) return { ok: false, message: "No hay ninguna solicitud que revisar." };
  if (apply) {
    const { error } = await supabase
      .from("patients")
      .update({
        allergies: prefs.allergies,
        intolerances: prefs.intolerances,
        allergies_other: prefs.allergies_other,
        aversions: prefs.dislikes.slice(0, 50),
      })
      .eq("id", patientId);
    if (error) return { ok: false, message: GENERIC_ERROR };
  }
  const { error } = await supabase.from("patient_preferences").update({ reviewed_at: new Date().toISOString() }).eq("patient_id", patientId);
  if (error) return { ok: false, message: GENERIC_ERROR };
  revalidatePath(`/pacientes/${patientId}`);
  return { ok: true, message: apply ? "Cambios aplicados a la ficha clínica." : "Solicitud revisada sin cambios en la ficha." };
}

/** Guarda las comidas fijas de la ficha (las respeta el generador de dietas). */
export async function saveFixedMeals(patientId: string, meals: unknown): Promise<ActionState> {
  await requireNutritionist();
  if (!uuid.safeParse(patientId).success) return { ok: false, message: "Paciente no válido" };
  const parsed = fixedMealsSchema.safeParse(meals);
  if (!parsed.success) return { ok: false, message: parsed.error.issues[0]?.message ?? "Revisa las comidas fijas." };
  const supabase = await createClient();
  const { data: patient, error } = await supabase
    .from("patients")
    .update({ fixed_meals: parsed.data })
    .eq("id", patientId)
    .select("allergies, intolerances, allergies_other, aversions")
    .maybeSingle();
  if (error || !patient) return { ok: false, message: GENERIC_ERROR };

  // Si el paciente solo pedía comidas fijas y ya están todas creadas, su solicitud queda revisada.
  let reviewed = false;
  const { data: prefs } = await supabase
    .from("patient_preferences")
    .select("allergies, intolerances, allergies_other, dislikes, fixed_meals, updated_at, reviewed_at")
    .eq("patient_id", patientId)
    .maybeSingle();
  if (prefs && (!prefs.reviewed_at || prefs.reviewed_at < prefs.updated_at)) {
    const same = (a: string[], b: string[]) => {
      const n = (x: string[]) => [...new Set(x.map((v) => v.trim().toLowerCase()))].sort().join("|");
      return n(a) === n(b);
    };
    const noDietChanges =
      same(prefs.allergies, patient.allergies) &&
      same(prefs.intolerances, patient.intolerances) &&
      same(prefs.dislikes, patient.aversions) &&
      (prefs.allergies_other ?? "").trim().toLowerCase() === (patient.allergies_other ?? "").trim().toLowerCase();
    const requested = parseFixedMealRequests(prefs.fixed_meals);
    if (noDietChanges && requested.length && requested.every((r) => parsed.data.some((m) => m.slot === r.slot))) {
      const { error: e2 } = await supabase.from("patient_preferences").update({ reviewed_at: new Date().toISOString() }).eq("patient_id", patientId);
      reviewed = !e2;
    }
  }
  revalidatePath(`/pacientes/${patientId}`);
  revalidatePath("/dashboard");
  return {
    ok: true,
    message: !parsed.data.length ? "Comidas fijas eliminadas." : reviewed ? "Comidas fijas guardadas. La solicitud del paciente queda revisada." : "Comidas fijas guardadas.",
  };
}
