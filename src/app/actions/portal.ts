"use server";

import { revalidatePath } from "next/cache";
import { z } from "zod";
import { fixedMealRequestSchema, MEAL_SLOTS, parseFixedMealRequests, parseFixedMeals } from "@/lib/diet/fixed-meals";
import { requirePatient } from "@/lib/auth";
import { createClient } from "@/lib/supabase/server";
import { ALLERGEN_OPTIONS, INTOLERANCE_OPTIONS } from "@/lib/patients/constants";
import { fieldErrorsFrom, optionalNumber, optionalText, type ActionState } from "@/lib/validation";

const ALLERGEN_VALUES = ALLERGEN_OPTIONS.map((o) => o.value) as unknown as [string, ...string[]];
const INTOLERANCE_VALUES = INTOLERANCE_OPTIONS.map((o) => o.value) as unknown as [string, ...string[]];

const schema = z
  .object({
    measured_at: z.iso.date("Fecha no válida"),
    weight_kg: optionalNumber(1, 400, "Peso"),
    waist_cm: optionalNumber(20, 300, "Cintura"),
    notes: optionalText(500),
  })
  .refine((v) => v.weight_kg != null || v.waist_cm != null, { path: ["weight_kg"], message: "Introduce el peso o la cintura" })
  .refine((v) => new Date(`${v.measured_at}T00:00:00`) <= new Date(), { path: ["measured_at"], message: "La fecha no puede ser futura" });

/** El paciente registra su propia medición. RLS impide escribir en fichas ajenas. */
export async function addOwnMeasurement(_prev: ActionState, formData: FormData): Promise<ActionState> {
  await requirePatient();
  const parsed = schema.safeParse(Object.fromEntries(formData));
  if (!parsed.success) return { ok: false, fieldErrors: fieldErrorsFrom(parsed.error) };
  const supabase = await createClient();
  const { data: me } = await supabase.from("patients").select("id").maybeSingle();
  if (!me) return { ok: false, message: "No se encontró tu ficha." };
  const { error } = await supabase.from("measurements").insert({
    ...parsed.data,
    patient_id: me.id,
    source: "patient",
    clinic_id: "00000000-0000-0000-0000-000000000000",
  });
  if (error) {
    return {
      ok: false,
      message: error.code === "42501" ? "Ahora mismo no puedes registrar mediciones. Tu nutricionista te indicará cuándo." : "No se pudo guardar.",
    };
  }
  revalidatePath("/portal");
  return { ok: true, message: "¡Registro guardado! Tu nutricionista lo verá en tu ficha." };
}

// ---------------------------------------------------------------------------
// Perfil y preferencias del paciente
// ---------------------------------------------------------------------------
const listFrom = (raw: FormDataEntryValue | null) =>
  String(raw ?? "")
    .split(/[,\n;]/)
    .map((s) => s.trim())
    .filter(Boolean)
    .slice(0, 60);

const prefsSchema = z.object({
  allergies: z.array(z.enum(ALLERGEN_VALUES)).default([]),
  intolerances: z.array(z.enum(INTOLERANCE_VALUES)).default([]),
  allergies_other: optionalText(500),
  likes: z.array(z.string().max(60)).max(60),
  dislikes: z.array(z.string().max(60)).max(60),
  notes: optionalText(2000),
  fixed_meals: z.array(fixedMealRequestSchema).max(6),
});

export async function savePreferences(_prev: ActionState, formData: FormData): Promise<ActionState> {
  await requirePatient();
  const parsed = prefsSchema.safeParse({
    allergies: formData.getAll("allergies"),
    intolerances: formData.getAll("intolerances"),
    allergies_other: formData.get("allergies_other"),
    likes: listFrom(formData.get("likes")),
    dislikes: listFrom(formData.get("dislikes")),
    notes: formData.get("notes"),
    fixed_meals: MEAL_SLOTS.flatMap((slot) => {
      const description = String(formData.get(`fixed_${slot}`) ?? "").trim();
      return description ? [{ slot, description }] : [];
    }),
  });
  if (!parsed.success) return { ok: false, message: "Revisa los campos.", fieldErrors: fieldErrorsFrom(parsed.error) };
  const supabase = await createClient();
  const { data: me } = await supabase.from("patients").select("id, allergies, intolerances, allergies_other, aversions, fixed_meals").maybeSingle();
  if (!me) return { ok: false, message: "No se encontró tu ficha." };
  let data = parsed.data;
  if (formData.get("mode") === "add") {
    // «Añadir»: se suma a lo que ya hay (la solicitud en revisión o, si no hay, la ficha). Nunca quita nada.
    const { data: prev } = await supabase
      .from("patient_preferences")
      .select("allergies, intolerances, allergies_other, likes, dislikes, fixed_meals, updated_at, reviewed_at")
      .maybeSingle();
    const inReview = !!prev && (!prev.reviewed_at || prev.reviewed_at < prev.updated_at);
    const base = inReview
      ? { allergies: prev.allergies, intolerances: prev.intolerances, allergies_other: prev.allergies_other, dislikes: prev.dislikes, fixed: parseFixedMealRequests(prev.fixed_meals) }
      : {
          allergies: me.allergies,
          intolerances: me.intolerances,
          allergies_other: me.allergies_other,
          dislikes: me.aversions,
          fixed: parseFixedMeals(me.fixed_meals).map((m) => ({ slot: m.slot, description: m.title })),
        };
    const union = (a: string[], b: string[]) => {
      const seen = new Set(a.map((x) => x.trim().toLowerCase()));
      return [...a, ...b.filter((x) => !seen.has(x.trim().toLowerCase()))];
    };
    const other = [base.allergies_other?.trim(), data.allergies_other?.trim()].filter(Boolean).join(", ");
    data = {
      allergies: union(base.allergies, data.allergies) as typeof data.allergies,
      intolerances: union(base.intolerances, data.intolerances) as typeof data.intolerances,
      allergies_other: other ? other.slice(0, 500) : null,
      likes: union(prev?.likes ?? [], data.likes).slice(0, 60),
      dislikes: union(base.dislikes, data.dislikes).slice(0, 60),
      notes: data.notes,
      fixed_meals: [...base.fixed, ...data.fixed_meals.filter((m) => !base.fixed.some((b) => b.slot === m.slot))].slice(0, 6),
    };
  }
  const { error } = await supabase
    .from("patient_preferences")
    .upsert({ ...data, patient_id: me.id, clinic_id: "00000000-0000-0000-0000-000000000000" }, { onConflict: "patient_id" });
  if (error) return { ok: false, message: "No se pudo guardar." };
  revalidatePath("/portal/perfil");
  return { ok: true, message: "Solicitud enviada. Tu nutricionista la revisará antes de cambiar tu ficha." };
}

export async function updateMyContact(_prev: ActionState, formData: FormData): Promise<ActionState> {
  await requirePatient();
  const parsed = z
    .object({ full_name: z.string().trim().min(2, "Introduce tu nombre").max(160), phone: optionalText(30) })
    .safeParse(Object.fromEntries(formData));
  if (!parsed.success) return { ok: false, fieldErrors: fieldErrorsFrom(parsed.error) };
  const supabase = await createClient();
  const user = await requirePatient();
  const [{ error: e1 }, { error: e2 }] = await Promise.all([
    supabase.from("profiles").update({ full_name: parsed.data.full_name }).eq("id", user.id),
    supabase.rpc("portal_update_contact", { p_phone: parsed.data.phone ?? "" }),
  ]);
  if (e1 || e2) return { ok: false, message: "No se pudo guardar." };
  revalidatePath("/portal", "layout");
  return { ok: true, message: "Datos actualizados." };
}

const CONSENT_MESSAGES: Record<string, [string, string]> = {
  tratamiento_datos: ["Consentimiento de tratamiento de datos registrado.", "Has retirado el consentimiento de tratamiento de datos. Tu nutricionista se pondrá en contacto contigo."],
  comunicaciones: ["Recibirás recordatorios de tus citas.", "Ya no recibirás recordatorios."],
};

export async function setMyConsent(type: string, granted: boolean): Promise<ActionState> {
  await requirePatient();
  if (!(type in CONSENT_MESSAGES)) return { ok: false, message: "Consentimiento no válido." };
  const supabase = await createClient();
  const { error } = await supabase.rpc("portal_set_consent", { p_type: type, p_granted: granted });
  if (error) return { ok: false, message: "No se pudo guardar." };
  revalidatePath("/portal", "layout");
  return { ok: true, message: CONSENT_MESSAGES[type][granted ? 0 : 1] };
}

/** El paciente confirma una cita o avisa de que no puede asistir. */
export async function respondToAppointment(appointmentId: string, response: "confirmada" | "no_puede", message?: string): Promise<ActionState> {
  await requirePatient();
  const parsed = z
    .object({ id: z.uuid(), response: z.enum(["confirmada", "no_puede"]), message: z.string().trim().max(500).optional() })
    .safeParse({ id: appointmentId, response, message });
  if (!parsed.success) return { ok: false, message: "Datos no válidos." };
  const supabase = await createClient();
  const { error } = await supabase.rpc("portal_respond_appointment", {
    p_appointment: parsed.data.id,
    p_response: parsed.data.response,
    p_message: parsed.data.message ?? "",
  });
  if (error) return { ok: false, message: "No se pudo enviar tu respuesta. Es posible que la cita ya haya pasado o se haya cancelado." };
  revalidatePath("/portal");
  return {
    ok: true,
    message: parsed.data.response === "confirmada" ? "Cita confirmada. ¡Te esperamos!" : "Hemos avisado a tu nutricionista. Se pondrá en contacto contigo para buscar otra fecha.",
  };
}
