"use server";

import { revalidatePath } from "next/cache";
import { z } from "zod";
import { requireNutritionist } from "@/lib/auth";
import { createClient } from "@/lib/supabase/server";
import { fieldErrorsFrom, optionalText, type ActionState } from "@/lib/validation";

const clinicSchema = z.object({
  name: z.string().trim().min(2, "Mínimo 2 caracteres").max(120),
  professional_name: optionalText(160),
  professional_id: optionalText(40),
  tax_id: optionalText(20),
  address: optionalText(300),
  phone: optionalText(30),
  email: z
    .string()
    .trim()
    .transform((v) => (v === "" ? null : v))
    .nullable()
    .optional()
    .transform((v) => v ?? null)
    .refine((v) => v === null || z.email().safeParse(v).success, "Correo no válido"),
});

export async function updateClinic(_prev: ActionState, formData: FormData): Promise<ActionState> {
  const user = await requireNutritionist();
  const parsed = clinicSchema.safeParse(Object.fromEntries(formData));
  if (!parsed.success) return { ok: false, message: "Revisa los campos.", fieldErrors: fieldErrorsFrom(parsed.error) };
  const supabase = await createClient();
  const { error } = await supabase.from("clinics").update(parsed.data).eq("id", user.clinicId);
  if (error) return { ok: false, message: "No se pudo guardar." };
  revalidatePath("/configuracion");
  return { ok: true, message: "Datos de la consulta guardados." };
}

export async function updateMyName(_prev: ActionState, formData: FormData): Promise<ActionState> {
  const user = await requireNutritionist();
  const parsed = z.object({ full_name: z.string().trim().min(2, "Mínimo 2 caracteres").max(160) }).safeParse(Object.fromEntries(formData));
  if (!parsed.success) return { ok: false, fieldErrors: fieldErrorsFrom(parsed.error) };
  const supabase = await createClient();
  const { error } = await supabase.from("profiles").update({ full_name: parsed.data.full_name }).eq("id", user.id);
  if (error) return { ok: false, message: "No se pudo guardar." };
  revalidatePath("/", "layout");
  return { ok: true, message: "Nombre actualizado." };
}
