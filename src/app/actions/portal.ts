"use server";

import { revalidatePath } from "next/cache";
import { z } from "zod";
import { requirePatient } from "@/lib/auth";
import { createClient } from "@/lib/supabase/server";
import { fieldErrorsFrom, optionalNumber, optionalText, type ActionState } from "@/lib/validation";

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
  if (error) return { ok: false, message: "No se pudo guardar." };
  revalidatePath("/portal");
  return { ok: true, message: "¡Registro guardado! Tu nutricionista lo verá en tu ficha." };
}
