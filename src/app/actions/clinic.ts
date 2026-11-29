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

export async function setClinicLogo(path: string | null): Promise<ActionState> {
  const user = await requireNutritionist();
  if (path !== null && !new RegExp(`^${user.clinicId}/logo-\\d+\\.(png|jpg)$`).test(path)) return { ok: false, message: "Archivo no válido." };
  const supabase = await createClient();
  const { data: clinic } = await supabase.from("clinics").select("logo_path").eq("id", user.clinicId).single();
  const { error } = await supabase.from("clinics").update({ logo_path: path }).eq("id", user.clinicId);
  if (error) return { ok: false, message: "No se pudo guardar el logo." };
  if (clinic?.logo_path && clinic.logo_path !== path) await supabase.storage.from("clinic-assets").remove([clinic.logo_path]);
  revalidatePath("/configuracion");
  return { ok: true, message: path ? "Logo actualizado." : "Logo eliminado." };
}
