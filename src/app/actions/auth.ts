"use server";

import { redirect } from "next/navigation";
import { z } from "zod";
import { getSessionUser, homeFor } from "@/lib/auth";
import { isEmailAuthorizedForSignup, isNutritionistSignupEnabled } from "@/lib/signup";
import { createAdminClient } from "@/lib/supabase/admin";
import { siteUrl } from "@/lib/supabase/env";
import { createClient } from "@/lib/supabase/server";
import { fieldErrorsFrom, passwordSchema, type ActionState } from "@/lib/validation";

const loginSchema = z.object({
  email: z.email("Introduce un correo válido").trim().toLowerCase(),
  password: z.string().min(1, "Introduce tu contraseña"),
});

export async function signIn(_prev: ActionState, formData: FormData): Promise<ActionState> {
  const parsed = loginSchema.safeParse(Object.fromEntries(formData));
  if (!parsed.success) return { ok: false, fieldErrors: fieldErrorsFrom(parsed.error) };

  const supabase = await createClient();
  const { error } = await supabase.auth.signInWithPassword(parsed.data);
  if (error) {
    // Mensaje genérico: no revelamos si el correo existe.
    return { ok: false, message: "Correo o contraseña incorrectos." };
  }
  const user = await getSessionUser();
  if (!user) {
    await supabase.auth.signOut();
    return { ok: false, message: "Tu cuenta no tiene un perfil activo. Contacta con tu nutricionista." };
  }
  redirect(homeFor(user.role));
}

export async function requestPasswordReset(_prev: ActionState, formData: FormData): Promise<ActionState> {
  const parsed = z.object({ email: z.email("Introduce un correo válido").trim().toLowerCase() }).safeParse(
    Object.fromEntries(formData),
  );
  if (!parsed.success) return { ok: false, fieldErrors: fieldErrorsFrom(parsed.error) };

  const supabase = await createClient();
  await supabase.auth.resetPasswordForEmail(parsed.data.email, {
    redirectTo: `${siteUrl()}/auth/confirm?next=/cuenta/contrasena`,
  });
  // Siempre la misma respuesta, exista o no la cuenta.
  return { ok: true, message: "Si el correo está registrado, recibirás un enlace para restablecer la contraseña." };
}

const newPasswordSchema = z
  .object({ password: passwordSchema, confirm: z.string() })
  .refine((v) => v.password === v.confirm, { path: ["confirm"], message: "Las contraseñas no coinciden" });

export async function updatePassword(_prev: ActionState, formData: FormData): Promise<ActionState> {
  const parsed = newPasswordSchema.safeParse(Object.fromEntries(formData));
  if (!parsed.success) return { ok: false, fieldErrors: fieldErrorsFrom(parsed.error) };

  const supabase = await createClient();
  const { error } = await supabase.auth.updateUser({ password: parsed.data.password });
  if (error) {
    return {
      ok: false,
      message:
        error.code === "same_password"
          ? "La nueva contraseña debe ser distinta de la anterior."
          : "No se pudo actualizar la contraseña. Vuelve a solicitar el enlace.",
    };
  }
  const user = await getSessionUser();
  redirect(user ? homeFor(user.role) : "/login");
}

export async function signOut() {
  const supabase = await createClient();
  await supabase.auth.signOut();
  redirect("/login");
}

const registerSchema = z
  .object({
    full_name: z.string().trim().min(2, "Introduce tu nombre").max(160),
    clinic_name: z.string().trim().min(2, "Introduce el nombre de tu consulta").max(120),
    email: z.email("Introduce un correo válido").trim().toLowerCase(),
    password: passwordSchema,
    confirm: z.string(),
    terms: z.literal("on", { error: "Debes aceptar las condiciones para continuar" }),
  })
  .refine((v) => v.password === v.confirm, { path: ["confirm"], message: "Las contraseñas no coinciden" });

/**
 * Alta de la cuenta de profesional + su consulta. Solo para correos
 * autorizados expresamente (ver src/lib/signup.ts).
 */
export async function registerNutritionist(_prev: ActionState, formData: FormData): Promise<ActionState> {
  if (!isNutritionistSignupEnabled()) {
    return { ok: false, message: "El registro de nuevas cuentas no está disponible." };
  }
  const parsed = registerSchema.safeParse(Object.fromEntries(formData));
  if (!parsed.success) return { ok: false, message: "Revisa los campos marcados.", fieldErrors: fieldErrorsFrom(parsed.error) };
  const { email, password, full_name, clinic_name } = parsed.data;
  if (!isEmailAuthorizedForSignup(email)) {
    return { ok: false, message: "Este correo no está autorizado para crear una cuenta. El acceso es solo por invitación." };
  }

  const admin = createAdminClient();
  const { data: created, error } = await admin.auth.admin.createUser({ email, password, email_confirm: true });
  if (error || !created.user) {
    return {
      ok: false,
      message: error?.code === "email_exists" ? "Ya existe una cuenta con ese correo." : "No se pudo crear la cuenta. Inténtalo de nuevo.",
    };
  }
  const { data: clinic, error: clinicError } = await admin
    .from("clinics")
    .insert({ name: clinic_name, professional_name: full_name, email })
    .select("id")
    .single();
  const { error: profileError } = clinic
    ? await admin.from("profiles").insert({ id: created.user.id, clinic_id: clinic.id, role: "nutritionist", full_name })
    : { error: clinicError };
  if (clinicError || profileError) {
    if (clinic) await admin.from("clinics").delete().eq("id", clinic.id);
    await admin.auth.admin.deleteUser(created.user.id);
    return { ok: false, message: "No se pudo crear la consulta. Inténtalo de nuevo." };
  }

  const supabase = await createClient();
  await supabase.auth.signInWithPassword({ email, password });
  redirect("/dashboard");
}
